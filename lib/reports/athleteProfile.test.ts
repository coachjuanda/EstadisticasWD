import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeSupabase, type FakeDb } from '@/lib/testing/fakeSupabase';
import { getActiveMembership } from '@/lib/auth/activeMembership';
import { loadAthleteProfile } from './athleteProfile';

vi.mock('@/lib/auth/activeMembership', () => ({ getActiveMembership: vi.fn() }));
const asRole = (role: string) => vi.mocked(getActiveMembership).mockResolvedValue({ role } as never);

const roster = (athlete_id: string, id: string, team_id: string, sport: string, tournament_id: string, tournamentName: string, start_date: string) => ({
  athlete_id,
  roster_id: id,
  rosters: {
    id,
    team_id,
    tournament_id,
    teams: { name: team_id === 'eqH' ? 'WD Hielo' : 'WD Línea', sport, divisions: { name: 'U10' } },
    tournaments: { name: tournamentName, start_date },
  },
});

const stat = (athlete_id: string, sport: string, tournament_id: string, stats: Record<string, number>, participated = true) => ({
  athlete_id,
  participated,
  stats,
  team_id: sport === 'hockey_hielo' ? 'eqH' : 'eqL',
  teams: { sport },
  matches: { tournament_id, tournaments: { name: tournament_id } },
});

const def = (key: string, applies_to: string, sort_order: number, sport: string | null = null) => ({
  id: key,
  key,
  label: key,
  applies_to,
  scope: 'jugador',
  sort_order,
  sport,
});

const session = (scheduled_at: string) => ({ scheduled_at, training_session_divisions: [{ divisions: { name: 'U10' } }] });

const db = (): FakeDb => ({
  athlete_profiles: [
    { id: 'p1', full_name: 'Ana', position: 'jugador_de_campo' },
    { id: 'g1', full_name: 'Gabi', position: 'portero' },
  ],
  roster_players: [
    roster('p1', 'r1', 'eqL', 'hockey_linea', 't1', 'Liga Línea', '2026-08-01'),
    roster('p1', 'r3', 'eqL', 'hockey_linea', 't3', 'Copa Línea', '2026-06-01'),
    roster('p1', 'r2', 'eqH', 'hockey_hielo', 't2', 'Copa Hielo', '2026-10-01'),
    roster('g1', 'r1', 'eqL', 'hockey_linea', 't1', 'Liga Línea', '2026-08-01'),
  ],
  match_player_stats: [
    stat('p1', 'hockey_linea', 't1', { goals: 2, plus: 3, minus: 1 }),
    stat('p1', 'hockey_linea', 't3', { goals: 1, plus: 1, minus: 2 }),
    stat('p1', 'hockey_hielo', 't2', { goals: 4, assists: 1 }),
    stat('p1', 'hockey_linea', 't1', { goals: 9 }, false), // no jugó: no suma
    stat('g1', 'hockey_linea', 't1', { shots_received: 12, goals_received: 2 }),
    stat('g1', 'hockey_linea', 't1', { shots_received: 8, goals_received: 1 }),
  ],
  stat_definitions: [
    def('goals', 'jugador_de_campo', 1),
    def('assists', 'jugador_de_campo', 2),
    def('plus', 'jugador_de_campo', 3),
    def('minus', 'jugador_de_campo', 4),
    def('blocked', 'jugador_de_campo', 5, 'hockey_linea'), // solo existe en hockey línea
    def('shots_received', 'portero', 1),
    def('goals_received', 'portero', 2),
  ],
  training_attendance: [
    ...Array.from({ length: 12 }, (_, i) => ({
      athlete_id: 'p1',
      id: `t${String(i).padStart(2, '0')}`,
      present: i % 3 !== 0, // 4 ausencias de 12
      training_sessions: session(`2026-${i < 5 ? '10' : '11'}-${String(i + 10).padStart(2, '0')}T17:00:00+00:00`),
    })),
    { athlete_id: 'p1', id: 'huerfana', present: true, training_sessions: null }, // sesión borrada: se ignora
    { athlete_id: 'g1', id: 'otro', present: false, training_sessions: session('2026-11-01T17:00:00+00:00') },
  ],
  coach_teams: [{ coach_id: 'coach-linea', team_id: 'eqL' }],
});

const cards = (res: Awaited<ReturnType<typeof loadAthleteProfile>>) =>
  res.ok ? Object.fromEntries(res.data.statCards.map((c) => [c.key, c.value])) : null;

beforeEach(() => {
  asRole('admin');
});

describe('loadAthleteProfile: deporte y torneos', () => {
  it('por defecto muestra el deporte con el torneo más reciente, sin mezclar deportes', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'p1');
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.selectedSport).toBe('hockey_hielo');
    expect(res.data.availableSports).toEqual([
      { sport: 'hockey_hielo', label: 'Hockey en hielo' },
      { sport: 'hockey_linea', label: 'Hockey en línea' },
    ]);
    // Solo hielo: sin la tarjeta "blocked" (no existe en hielo) y +/- en 0.
    expect(cards(res)).toEqual({ goals: 4, assists: 1, plus: 0, minus: 0, plus_minus: 0 });
    expect(res.data.matchesInScope).toBe(1);
  });

  it('al elegir hockey línea suma sus torneos y muestra las estadísticas propias de ese deporte', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'p1', undefined, undefined, 'hockey_linea');
    if (!res.ok) throw new Error('debía cargar');
    expect(cards(res)).toEqual({ goals: 3, assists: 0, plus: 4, minus: 3, blocked: 0, plus_minus: 1 });
    expect(res.data.tournamentsPlayed.map((t) => t.id).sort()).toEqual(['t1', 't3']);
  });

  it('filtra por torneo dentro del deporte', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'p1', 't1', undefined, 'hockey_linea');
    expect(cards(res)).toMatchObject({ goals: 2, plus_minus: 2 });
    expect(res.ok && res.data.matchesInScope).toBe(1);
  });

  it('ignora un deporte pedido en la URL que el deportista no juega', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'p1', undefined, undefined, 'futbol');
    expect(res.ok && res.data.selectedSport).toBe('hockey_hielo');
  });
});

describe('loadAthleteProfile: porteros', () => {
  it('calcula el % de atajadas (SV%) con todos sus partidos', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'g1');
    // 20 tiros, 3 goles -> 17/20 = 85%.
    expect(cards(res)).toEqual({ shots_received: 20, goals_received: 3, save_pct: '85%' });
    expect(res.ok && res.data.isGoalie).toBe(true);
  });

  it('sin tiros recibidos muestra "—" en vez de dividir por cero', async () => {
    const base = db();
    const { client } = createFakeSupabase({ ...base, match_player_stats: [] });
    expect(cards(await loadAthleteProfile(client, 'g1'))).toMatchObject({ save_pct: '—' });
  });
});

describe('loadAthleteProfile: asistencia a entrenamientos', () => {
  it('calcula el % total ignorando sesiones borradas y de otros deportistas', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'p1');
    if (!res.ok) throw new Error('debía cargar');
    expect([res.data.attendanceTotal, res.data.attendancePresent, res.data.attendancePct]).toEqual([12, 8, 67]);
    expect(res.data.attendanceMonthOptions).toEqual(['2026-11', '2026-10']);
  });

  it('sin mes elegido muestra las 10 convocatorias más recientes', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'p1');
    if (!res.ok) throw new Error('debía cargar');
    const recent = res.data.recentTrainingSessions;
    expect(recent).toHaveLength(10);
    expect(recent[0].scheduledAt).toBe('2026-11-21T17:00:00+00:00');
    expect(recent.every((s, i) => i === 0 || recent[i - 1].scheduledAt >= s.scheduledAt)).toBe(true);
  });

  it('con mes elegido calcula el % de ese mes y lista todas sus convocatorias', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadAthleteProfile(client, 'p1', undefined, '2026-10');
    if (!res.ok) throw new Error('debía cargar');
    // Octubre = i 0..4 -> ausentes i=0 y i=3.
    expect([res.data.attendanceMonthTotal, res.data.attendanceMonthPresent, res.data.attendanceMonthPct]).toEqual([5, 3, 60]);
    expect(res.data.recentTrainingSessions).toHaveLength(5);
  });

  it('con temporada filtra stats (por inicio del torneo), nóminas y asistencia', async () => {
    const base = db();
    const starts: Record<string, string> = { t1: '2026-08-01', t3: '2026-06-01', t2: '2026-10-01' };
    const withDates = base.match_player_stats.map((r) => {
      const row = r as { matches: { tournament_id: string } };
      return { ...r, matches: { ...row.matches, tournaments: { name: row.matches.tournament_id, start_date: starts[row.matches.tournament_id] } } };
    });
    const { client } = createFakeSupabase({ ...base, match_player_stats: withDates });

    const s2 = await loadAthleteProfile(client, 'p1', undefined, undefined, 'hockey_linea', '2026-2');
    if (!s2.ok) throw new Error('debía cargar');
    expect(s2.data.statCards.find((c) => c.key === 'goals')?.value).toBe(2); // solo t1
    expect(s2.data.teamMemberships.map((m) => m.tournamentId).sort()).toEqual(['t1', 't2']);
    expect(s2.data.attendanceTotal).toBe(12);
    expect(s2.data.seasonsWithData.sort()).toEqual(['2026-1', '2026-2']);

    const s1 = await loadAthleteProfile(client, 'p1', undefined, undefined, 'hockey_linea', '2026-1');
    if (!s1.ok) throw new Error('debía cargar');
    expect(s1.data.statCards.find((c) => c.key === 'goals')?.value).toBe(1); // solo t3
    expect(s1.data.attendanceTotal).toBe(0);
    expect(s1.data.attendancePct).toBeNull();
  });

  it('sin entrenamientos el % queda vacío (no 0%)', async () => {
    const base = db();
    const { client } = createFakeSupabase({ ...base, training_attendance: [] });
    const res = await loadAthleteProfile(client, 'p1');
    expect(res.ok && [res.data.attendanceTotal, res.data.attendancePct]).toEqual([0, null]);
  });
});

describe('loadAthleteProfile: acceso', () => {
  it.each([
    ['deportista viendo su propio perfil', 'deportista', 'p1', true],
    ['deportista viendo el de otro', 'deportista', 'g1', false],
    ['coach de un equipo del deportista', 'coach', 'coach-linea', true],
    ['coach sin equipos', 'coach', 'coach-sin-equipos', false],
    ['scorekeeper', 'scorekeeper', 'sk1', false],
  ])('%s', async (_label, role, userId, allowed) => {
    asRole(role);
    const { client } = createFakeSupabase(db(), { userId });
    expect((await loadAthleteProfile(client, 'p1')).ok).toBe(allowed);
  });

  it('deportista inexistente -> not_found', async () => {
    const { client } = createFakeSupabase(db());
    expect(await loadAthleteProfile(client, 'nadie')).toEqual({ ok: false, reason: 'not_found' });
  });
});

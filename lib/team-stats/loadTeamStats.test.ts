import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeSupabase, type FakeDb } from '@/lib/testing/fakeSupabase';
import { getActiveMembership } from '@/lib/auth/activeMembership';
import { loadTeamStats } from './loadTeamStats';

vi.mock('@/lib/auth/activeMembership', () => ({ getActiveMembership: vi.fn() }));
const asRole = (role: string) => vi.mocked(getActiveMembership).mockResolvedValue({ role } as never);

const field = (full_name: string) => ({ full_name, position: 'jugador_de_campo' });
const goalie = (full_name: string) => ({ full_name, position: 'portero' });

const def = (id: string, key: string, scope: 'jugador' | 'equipo', applies_to: string | null, sort_order: number) => ({
  tournament_id: 't1',
  enabled: true,
  stat_definitions: { id, key, label: key.toUpperCase(), applies_to, scope, sort_order },
});

const match = (id: string, scheduled_at: string, status: string, away_team_name: string, tournament_id = 't1', home_team_id = 'eq1') => ({
  id,
  scheduled_at,
  status,
  away_team_name,
  tournament_id,
  home_team_id,
});

const mps = (match_id: string, athlete_id: string, stats: Record<string, number>, profile: object, participated = true, team_id = 'eq1') => ({
  match_id,
  athlete_id,
  team_id,
  participated,
  stats,
  athlete_profiles: profile,
});

const db = (): FakeDb => ({
  teams: [
    { id: 'eq1', name: 'Wild Dogs U10', divisions: { name: 'U10' } },
    { id: 'eq-vacio', name: 'Sin nómina', divisions: null },
  ],
  rosters: [
    {
      id: 'r1',
      team_id: 'eq1',
      tournament_id: 't1',
      tournaments: { id: 't1', name: 'Liga', start_date: '2026-08-01' },
      roster_players: [
        { athlete_id: 'p1', jersey_number: 9 },
        { athlete_id: 'p2', jersey_number: 7 },
        { athlete_id: 'g1', jersey_number: 1 },
      ],
    },
    // Torneo más reciente: es el que se abre por defecto.
    { id: 'r2', team_id: 'eq1', tournament_id: 't2', tournaments: { id: 't2', name: 'Copa', start_date: '2026-10-01' }, roster_players: [] },
    { id: 'r9', team_id: 'eq2', tournament_id: 't1', tournaments: { id: 't1', name: 'Liga', start_date: '2026-08-01' }, roster_players: [] },
  ],
  // Desordenados a propósito: deben salir por fecha ascendente.
  matches: [
    match('m3', '2026-09-19T10:00:00Z', 'en_vivo', 'Ciervos'),
    match('m1', '2026-09-05T10:00:00Z', 'finalizado', 'Águilas'),
    match('m4', '2026-09-26T10:00:00Z', 'programado', 'Delfines'),
    match('m2', '2026-09-12T10:00:00Z', 'finalizado', 'Búhos'),
    match('m5', '2026-10-10T10:00:00Z', 'finalizado', 'Rabbits', 't2'),
    match('m6', '2026-09-05T10:00:00Z', 'finalizado', 'Otro', 't1', 'eq2'), // otro equipo
  ],
  match_player_stats: [
    // m1: 3-1 (gana)
    mps('m1', 'p1', { goals: 2, shots: 4 }, field('Ana')),
    mps('m1', 'p2', { goals: 1, assists: 1 }, field('Beto')),
    mps('m1', 'g1', { shots_received: 8, goals_received: 1 }, goalie('Gabi')),
    mps('m1', 'p3', { goals: 5 }, field('Zoe'), false), // no jugó: no suma
    // m2: 1-2 (pierde)
    mps('m2', 'p1', { goals: 1, shots: 2 }, field('Ana')),
    mps('m2', 'g1', { shots_received: 5, goals_received: 2 }, goalie('Gabi')),
    // m3 (en vivo): 1-1 (empata, va contando)
    mps('m3', 'p2', { goals: 1 }, field('Beto')),
    mps('m3', 'g1', { shots_received: 3, goals_received: 1 }, goalie('Gabi')),
    // Otro torneo y otro equipo: nunca deben sumar en t1.
    mps('m5', 'p1', { goals: 4 }, field('Ana')),
    mps('m6', 'x', { goals: 7 }, field('Rival'), true, 'eq2'),
  ],
  match_team_stats: [
    { match_id: 'm1', team_id: 'eq1', stats: { pp_goals: 1, offsides: 3 } },
    { match_id: 'm2', team_id: 'eq1', stats: { pp_goals: 0 } },
  ],
  tournament_stat_config: [
    def('sd1', 'goals', 'jugador', 'jugador_de_campo', 1),
    def('sd2', 'assists', 'jugador', 'jugador_de_campo', 2),
    def('sd3', 'shots', 'jugador', 'jugador_de_campo', 3),
    def('sd4', 'plus', 'jugador', 'jugador_de_campo', 4),
    def('sd5', 'shots_received', 'jugador', 'portero', 1),
    def('sd6', 'pp_goals', 'equipo', null, 1),
  ],
  coach_teams: [{ coach_id: 'coach-eq1', team_id: 'eq1' }],
  roster_players: [{ id: 'rp1', athlete_id: 'p1', rosters: { team_id: 'eq1' } }],
});

async function loadT1() {
  const { client } = createFakeSupabase(db());
  const res = await loadTeamStats(client, 'eq1', 't1');
  if (!res.ok) throw new Error('debía cargar');
  return res.data;
}

beforeEach(() => {
  asRole('admin');
});

describe('loadTeamStats: resumen del torneo', () => {
  it('cuenta partidos jugados (incluye en vivo, excluye programados) y el récord G-P-E', async () => {
    const { summary } = await loadT1();
    expect(summary).toMatchObject({ matchesPlayed: 3, wins: 1, losses: 1, ties: 1, goalsFor: 5, goalsAgainst: 4 });
  });

  it('las 3 estadísticas destacadas son las primeras de jugador de campo del torneo', async () => {
    const { summary } = await loadT1();
    expect(summary.topStats).toEqual([
      { key: 'goals', label: 'GOALS', value: 5 },
      { key: 'assists', label: 'ASSISTS', value: 1 },
      { key: 'shots', label: 'SHOTS', value: 6 },
    ]);
  });

  it('suma la temporada del equipo: stats de jugadores + solo las stats de equipo configuradas', async () => {
    const data = await loadT1();
    // offsides está en match_team_stats pero no en la config del torneo: no aparece.
    expect(data.seasonTeamStats).toEqual({ goals: 5, shots: 6, assists: 1, shots_received: 16, goals_received: 4, pp_goals: 1 });
  });
});

describe('loadTeamStats: partido a partido', () => {
  it('lista los partidos por fecha con marcador y resultado; los programados sin datos', async () => {
    const { matches } = await loadT1();
    expect(matches.map((m) => [m.matchId, m.awayTeamName, m.homeScore, m.awayScore, m.result, m.played])).toEqual([
      ['m1', 'Águilas', 3, 1, 'win', true],
      ['m2', 'Búhos', 1, 2, 'loss', true],
      ['m3', 'Ciervos', 1, 1, 'tie', true],
      ['m4', 'Delfines', null, null, null, false],
    ]);
    expect(matches[3]).toMatchObject({ teamStats: null, playerStats: [] });
  });

  it('cada partido trae sus stats de equipo y jugadores ordenados por camiseta', async () => {
    const m1 = (await loadT1()).matches[0];
    expect(m1.teamStats).toEqual({ goals: 3, shots: 4, assists: 1, shots_received: 8, goals_received: 1, pp_goals: 1 });
    expect(m1.playerStats.map((p) => [p.jerseyNumber, p.fullName])).toEqual([
      [1, 'Gabi'],
      [7, 'Beto'],
      [9, 'Ana'],
    ]);
  });

  it('un partido sin fila de stats de equipo muestra 0 en las stats de equipo', async () => {
    const m3 = (await loadT1()).matches[2];
    expect(m3.teamStats).toMatchObject({ pp_goals: 0 });
  });
});

describe('loadTeamStats: tabla de temporada por jugador', () => {
  it('suma cada jugador en el torneo, separa porteros y ordena por camiseta', async () => {
    const data = await loadT1();
    expect(data.seasonFieldPlayers.map((p) => [p.jerseyNumber, p.fullName, p.stats])).toEqual([
      [7, 'Beto', { goals: 2, assists: 1 }],
      [9, 'Ana', { goals: 3, shots: 6 }],
    ]);
    expect(data.seasonGoalies.map((p) => [p.fullName, p.stats])).toEqual([['Gabi', { shots_received: 16, goals_received: 4 }]]);
    expect(data.rosterId).toBe('r1');
  });
});

describe('loadTeamStats: elección de torneo', () => {
  it('sin torneo en la URL abre el de inicio más reciente y lista los torneos del equipo', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadTeamStats(client, 'eq1');
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.tournaments).toEqual([
      { id: 't2', name: 'Copa' },
      { id: 't1', name: 'Liga' },
    ]);
    expect([res.data.selectedTournamentId, res.data.summary.goalsFor, res.data.summary.matchesPlayed]).toEqual(['t2', 4, 1]);
  });

  it('un torneo de la URL que el equipo no juega cae en el por defecto', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadTeamStats(client, 'eq1', 't-ajeno');
    expect(res.ok && res.data.selectedTournamentId).toBe('t2');
  });

  it('torneo sin partidos jugados: todo en cero y sin stats de temporada', async () => {
    const base = db();
    const { client } = createFakeSupabase({ ...base, matches: base.matches.filter((m) => m.status === 'programado') });
    const res = await loadTeamStats(client, 'eq1', 't1');
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.summary).toMatchObject({ matchesPlayed: 0, wins: 0, goalsFor: 0 });
    expect(res.data.seasonTeamStats).toBeNull();
    expect(res.data.seasonFieldPlayers).toEqual([]);
  });

  it('equipo sin ninguna nómina: respuesta vacía, sin error', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadTeamStats(client, 'eq-vacio');
    expect(res.ok && res.data).toMatchObject({ teamName: 'Sin nómina', tournaments: [], matches: [], seasonTeamStats: null });
  });
});

describe('loadTeamStats: acceso', () => {
  it.each([
    ['coach del equipo', 'coach', 'coach-eq1', true],
    ['coach de otro equipo', 'coach', 'coach-otro', false],
    ['deportista de la nómina', 'deportista', 'p1', true],
    ['deportista de otro equipo', 'deportista', 'p2', false],
    ['scorekeeper', 'scorekeeper', 'sk1', false],
  ])('%s', async (_label, role, userId, allowed) => {
    asRole(role);
    const { client } = createFakeSupabase(db(), { userId });
    expect((await loadTeamStats(client, 'eq1', 't1')).ok).toBe(allowed);
  });

  it('el deportista queda identificado para resaltarse en la tabla', async () => {
    asRole('deportista');
    const { client } = createFakeSupabase(db(), { userId: 'p1' });
    const res = await loadTeamStats(client, 'eq1', 't1');
    expect(res.ok && [res.data.viewerRole, res.data.viewerAthleteId]).toEqual(['deportista', 'p1']);
  });

  it('equipo inexistente -> not_found; sin sesión -> unauthorized', async () => {
    expect(await loadTeamStats(createFakeSupabase(db()).client, 'nope')).toEqual({ ok: false, reason: 'not_found' });
    expect(await loadTeamStats(createFakeSupabase(db(), { userId: null }).client, 'eq1')).toEqual({ ok: false, reason: 'unauthorized' });
  });
});

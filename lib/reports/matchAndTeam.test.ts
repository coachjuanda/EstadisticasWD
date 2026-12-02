import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeSupabase, type FakeDb } from '@/lib/testing/fakeSupabase';
import { getActiveMembership } from '@/lib/auth/activeMembership';
import { loadMatchBoxScore } from './matchBoxScore';
import { loadTeamSummary } from './teamSummary';

vi.mock('@/lib/auth/activeMembership', () => ({ getActiveMembership: vi.fn() }));
const asRole = (role: string) => vi.mocked(getActiveMembership).mockResolvedValue({ role } as never);

const field = (full_name: string) => ({ full_name, position: 'jugador_de_campo' });
const goalie = (full_name: string) => ({ full_name, position: 'portero' });
const statDef = (id: string, key: string, sort_order: number) => ({
  id,
  key,
  label: key,
  applies_to: 'jugador_de_campo',
  scope: 'jugador' as const,
  sort_order,
});

// Configuración de estadísticas: solo las habilitadas del torneo t1 cuentan.
const statConfig = [
  { tournament_id: 't1', enabled: true, stat_definitions: statDef('sd1', 'goals', 1) },
  { tournament_id: 't1', enabled: true, stat_definitions: statDef('sd2', 'assists', 2) },
  { tournament_id: 't1', enabled: false, stat_definitions: statDef('sd3', 'faceoffs', 3) },
  { tournament_id: 't2', enabled: true, stat_definitions: statDef('sd4', 'blocked', 4) },
];

const coachTeams = [{ coach_id: 'coach-eq1', team_id: 'eq1' }];

beforeEach(() => {
  asRole('admin');
});

describe('loadMatchBoxScore (reporte de un partido)', () => {
  const db = (): FakeDb => ({
    matches: [
      {
        id: 'm1',
        status: 'finalizado',
        scheduled_at: '2026-10-31T10:42:00+00:00',
        location: 'Patinódromo',
        away_team_name: 'Rabbits',
        home_team_id: 'eq1',
        tournament_id: 't1',
        teams: { name: 'Wild Dogs U10' },
        tournaments: { name: 'Liga' },
      },
    ],
    match_player_stats: [
      { match_id: 'm1', athlete_id: 'p1', participated: true, stats: { goals: 2, assists: 1 }, athlete_profiles: field('Ana') },
      { match_id: 'm1', athlete_id: 'p2', participated: true, stats: { goals: 1 }, athlete_profiles: field('Beto') },
      { match_id: 'm1', athlete_id: 'g1', participated: true, stats: { shots_received: 10, goals_received: 3 }, athlete_profiles: goalie('Gabi') },
      // No jugó: aparece en "no jugaron" y sus números NO cuentan para el marcador.
      { match_id: 'm1', athlete_id: 'p4', participated: false, stats: { goals: 4 }, athlete_profiles: field('Zoe') },
      // Otro partido: nunca debe colarse.
      { match_id: 'm2', athlete_id: 'p1', participated: true, stats: { goals: 9 }, athlete_profiles: field('Ana') },
    ],
    rosters: [
      {
        team_id: 'eq1',
        tournament_id: 't1',
        id: 'r1',
        roster_players: [
          { athlete_id: 'p1', jersey_number: 9 },
          { athlete_id: 'p2', jersey_number: 7 },
          { athlete_id: 'g1', jersey_number: 1 },
          { athlete_id: 'p4', jersey_number: 12 },
        ],
      },
      // Misma camiseta de otro torneo: no debe usarse.
      { team_id: 'eq1', tournament_id: 't2', id: 'r2', roster_players: [{ athlete_id: 'p1', jersey_number: 99 }] },
    ],
    tournament_stat_config: statConfig,
    match_team_stats: [
      { match_id: 'm1', team_id: 'eq1', stats: { pp_goals: 1 } },
      { match_id: 'm2', team_id: 'eq1', stats: { pp_goals: 5 } },
    ],
    coach_teams: coachTeams,
    roster_players: [{ id: 'rp1', athlete_id: 'p1', rosters: { team_id: 'eq1', tournament_id: 't1' } }],
  });

  it('calcula el marcador solo con quienes jugaron: goles propios vs goles recibidos por el portero', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadMatchBoxScore(client, 'm1');
    expect(res.ok && [res.data.homeScore, res.data.awayScore]).toEqual([3, 3]);
  });

  it('separa jugadores de campo y porteros, ordenados por camiseta del torneo correcto', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadMatchBoxScore(client, 'm1');
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.fieldPlayers.map((p) => [p.label, p.stats])).toEqual([
      ['#7 Beto', { goals: 1 }],
      ['#9 Ana', { goals: 2, assists: 1 }],
    ]);
    expect(res.data.goalies.map((p) => p.label)).toEqual(['#1 Gabi']);
    expect(res.data.didNotPlay).toEqual([{ athleteId: 'p4', label: '#12 Zoe' }]);
  });

  it('trae datos del partido, estadísticas del equipo y solo las estadísticas habilitadas del torneo', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadMatchBoxScore(client, 'm1');
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data).toMatchObject({
      homeTeamName: 'Wild Dogs U10',
      awayTeamName: 'Rabbits',
      tournamentName: 'Liga',
      status: 'finalizado',
      location: 'Patinódromo',
      teamStats: { stats: { pp_goals: 1 } },
    });
    expect(res.data.statDefs.map((s) => s.key)).toEqual(['goals', 'assists']);
  });

  it('partido inexistente -> not_found', async () => {
    const { client } = createFakeSupabase(db());
    expect(await loadMatchBoxScore(client, 'nope')).toEqual({ ok: false, reason: 'not_found' });
  });

  it.each([
    ['coach de ese equipo', 'coach', 'coach-eq1', true],
    ['coach de otro equipo', 'coach', 'coach-otro', false],
    ['deportista en la nómina', 'deportista', 'p1', true],
    ['deportista fuera de la nómina', 'deportista', 'p2', false],
    ['scorekeeper', 'scorekeeper', 'sk1', false],
  ])('acceso: %s', async (_label, role, userId, allowed) => {
    asRole(role);
    const { client } = createFakeSupabase(db(), { userId });
    const res = await loadMatchBoxScore(client, 'm1');
    expect(res.ok).toBe(allowed);
    if (!allowed) expect(res).toEqual({ ok: false, reason: 'unauthorized' });
  });

  it('sin sesión -> unauthorized', async () => {
    const { client } = createFakeSupabase(db(), { userId: null });
    expect(await loadMatchBoxScore(client, 'm1')).toEqual({ ok: false, reason: 'unauthorized' });
  });
});

describe('loadTeamSummary (reporte de equipo en un torneo)', () => {
  const mps = (match_id: string, athlete_id: string, stats: Record<string, number>, participated = true, team_id = 'eq1') => ({
    match_id,
    athlete_id,
    team_id,
    participated,
    stats,
  });

  const db = (): FakeDb => ({
    rosters: [
      {
        id: 'r1',
        team_id: 'eq1',
        tournament_id: 't1',
        teams: { name: 'Wild Dogs U10', divisions: { name: 'U10' } },
        tournaments: { name: 'Liga' },
      },
    ],
    roster_players: [
      { roster_id: 'r1', athlete_id: 'p1', jersey_number: 9, athlete_profiles: field('Ana') },
      { roster_id: 'r1', athlete_id: 'p2', jersey_number: 7, athlete_profiles: field('Beto') },
      { roster_id: 'r1', athlete_id: 'g1', jersey_number: 1, athlete_profiles: goalie('Gabi') },
      { roster_id: 'r1', athlete_id: 'p6', jersey_number: null, athlete_profiles: field('Nuevo') },
      { roster_id: 'r2', athlete_id: 'x', jersey_number: 5, athlete_profiles: field('De otra nómina') },
    ],
    matches: [
      { id: 'm1', home_team_id: 'eq1', tournament_id: 't1', status: 'finalizado' },
      { id: 'm2', home_team_id: 'eq1', tournament_id: 't1', status: 'en_vivo' },
      { id: 'm3', home_team_id: 'eq1', tournament_id: 't1', status: 'programado' },
      { id: 'm4', home_team_id: 'eq1', tournament_id: 't2', status: 'finalizado' },
      { id: 'm5', home_team_id: 'eq2', tournament_id: 't1', status: 'finalizado' },
    ],
    match_player_stats: [
      mps('m1', 'p1', { goals: 2 }),
      mps('m2', 'p1', { goals: 1, assists: 1 }),
      mps('m1', 'p2', { assists: 2 }),
      mps('m1', 'p2', { goals: 5 }, false), // no jugó: no suma
      mps('m3', 'p1', { goals: 9 }), // partido programado: no suma
      mps('m4', 'p1', { goals: 7 }), // otro torneo: no suma
      mps('m1', 'g1', { shots_received: 12, goals_received: 2 }),
    ],
    match_team_stats: [
      { match_id: 'm1', team_id: 'eq1', stats: { pp_goals: 1 } },
      { match_id: 'm2', team_id: 'eq1', stats: { pp_goals: 2, offsides: 1 } },
      { match_id: 'm3', team_id: 'eq1', stats: { pp_goals: 9 } },
    ],
    tournament_stat_config: statConfig,
    coach_teams: coachTeams,
  });

  it('suma las estadísticas de cada jugador en los partidos jugados o en vivo del torneo', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadTeamSummary(client, 'r1');
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.matchesConsidered).toBe(2);
    expect(res.data.fieldPlayers.map((p) => [p.label, p.stats])).toEqual([
      ['#7 Beto', { assists: 2 }],
      ['#9 Ana', { goals: 3, assists: 1 }],
      ['#— Nuevo', {}], // en la nómina pero sin partidos: aparece con todo en cero
    ]);
    expect(res.data.goalies.map((p) => [p.label, p.stats])).toEqual([['#1 Gabi', { shots_received: 12, goals_received: 2 }]]);
  });

  it('suma las estadísticas de equipo de esos mismos partidos', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadTeamSummary(client, 'r1');
    expect(res.ok && res.data.teamStats).toEqual({ stats: { pp_goals: 3, offsides: 1 } });
    expect(res.ok && [res.data.teamName, res.data.divisionName, res.data.tournamentName]).toEqual(['Wild Dogs U10', 'U10', 'Liga']);
  });

  it('sin partidos jugados: jugadores en cero y sin estadísticas de equipo', async () => {
    const base = db();
    const { client } = createFakeSupabase({ ...base, matches: base.matches.filter((m) => m.status === 'programado') });
    const res = await loadTeamSummary(client, 'r1');
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.matchesConsidered).toBe(0);
    expect(res.data.teamStats).toBeNull();
    expect(res.data.fieldPlayers.every((p) => Object.keys(p.stats).length === 0)).toBe(true);
  });

  it('nómina inexistente -> not_found', async () => {
    const { client } = createFakeSupabase(db());
    expect(await loadTeamSummary(client, 'nope')).toEqual({ ok: false, reason: 'not_found' });
  });

  it.each([
    ['coach de ese equipo', 'coach', 'coach-eq1', true],
    ['coach de otro equipo', 'coach', 'coach-otro', false],
    ['deportista de la nómina', 'deportista', 'p1', true],
    ['deportista de otra nómina', 'deportista', 'x', false],
    ['scorekeeper', 'scorekeeper', 'sk1', false],
  ])('acceso: %s', async (_label, role, userId, allowed) => {
    asRole(role);
    const { client } = createFakeSupabase(db(), { userId });
    expect((await loadTeamSummary(client, 'r1')).ok).toBe(allowed);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeSupabase, MAX_ROWS, type FakeDb } from '@/lib/testing/fakeSupabase';
import { getActiveMembership } from '@/lib/auth/activeMembership';
import { loadAthleteTrainingAttendance, loadCoachTrainingAttendance } from './trainingAttendance';

vi.mock('@/lib/auth/activeMembership', () => ({ getActiveMembership: vi.fn() }));
const asRole = (role: string) => vi.mocked(getActiveMembership).mockResolvedValue({ role } as never);

const div = (division_id: string, name: string) => ({ division_id, divisions: { name } });
const sessions = [
  { id: 's1', scheduled_at: '2026-10-05T17:00:00+00:00', training_session_divisions: [div('d10', 'U10')] },
  { id: 's2', scheduled_at: '2026-11-10T17:00:00+00:00', training_session_divisions: [div('d8', 'U8')] },
  { id: 's3', scheduled_at: '2026-11-20T17:00:00+00:00', training_session_divisions: [div('d10', 'U10'), div('d8', 'U8')] },
];
const sessionAt = (id: string) => ({ scheduled_at: sessions.find((s) => s.id === id)!.scheduled_at });

const att = (id: string, athlete_id: string, name: string, training_session_id: string, present: boolean) => ({
  id,
  athlete_id,
  training_session_id,
  present,
  athlete_profiles: { full_name: name },
  training_sessions: sessionAt(training_session_id),
});

const baseDb = (): FakeDb => ({
  training_sessions: sessions,
  training_attendance: [
    att('a1', 'ana', 'Ana', 's1', true),
    att('a2', 'ana', 'Ana', 's2', false),
    att('a3', 'ana', 'Ana', 's3', true),
    att('a4', 'beto', 'Beto', 's1', false),
    att('a5', 'beto', 'Beto', 's3', true),
  ],
});

beforeEach(() => {
  asRole('admin');
});

describe('loadAthleteTrainingAttendance', () => {
  it('suma asistencias y calcula el % por deportista, ordenado por nombre', async () => {
    const { client } = createFakeSupabase(baseDb());
    const res = await loadAthleteTrainingAttendance(client, { divisionIds: [] });
    expect(res.ok && res.data.summary).toEqual([
      { athleteId: 'ana', fullName: 'Ana', total: 3, present: 2, pct: 67 },
      { athleteId: 'beto', fullName: 'Beto', total: 2, present: 1, pct: 50 },
    ]);
  });

  it('filtra por rango de fechas', async () => {
    const { client } = createFakeSupabase(baseDb());
    const res = await loadAthleteTrainingAttendance(client, { divisionIds: [], dateFrom: '2026-11-01', dateTo: '2026-11-15' });
    expect(res.ok && res.data.summary).toEqual([{ athleteId: 'ana', fullName: 'Ana', total: 1, present: 0, pct: 0 }]);
  });

  it('filtra por división: cuenta solo sesiones que incluyen esa división', async () => {
    const { client } = createFakeSupabase(baseDb());
    // U8 está en s2 y s3 (s3 es compartida con U10).
    const res = await loadAthleteTrainingAttendance(client, { divisionIds: ['d8'] });
    expect(res.ok && res.data.summary).toEqual([
      { athleteId: 'ana', fullName: 'Ana', total: 2, present: 1, pct: 50 },
      { athleteId: 'beto', fullName: 'Beto', total: 1, present: 1, pct: 100 },
    ]);
  });

  it('con un deportista elegido devuelve su detalle, más reciente primero', async () => {
    const { client } = createFakeSupabase(baseDb());
    const res = await loadAthleteTrainingAttendance(client, { divisionIds: [], athleteId: 'ana' });
    expect(res.ok && res.data.meta.athleteName).toBe('Ana');
    expect(res.ok && res.data.detail).toEqual([
      { id: 'a3', scheduledAt: sessions[2].scheduled_at, divisionNames: 'U10, U8', present: true },
      { id: 'a2', scheduledAt: sessions[1].scheduled_at, divisionNames: 'U8', present: false },
      { id: 'a1', scheduledAt: sessions[0].scheduled_at, divisionNames: 'U10', present: true },
    ]);
  });

  it('sin deportista elegido no arma detalle y lista las divisiones en orden alfabético', async () => {
    const { client } = createFakeSupabase(baseDb());
    const res = await loadAthleteTrainingAttendance(client, { divisionIds: [] });
    expect(res.ok && res.data.detail).toEqual([]);
    expect(res.ok && res.data.meta.divisionNames).toEqual(['U10', 'U8']);
  });

  it('no se corta con más de 1000 filas: pagina hasta traerlas todas', async () => {
    const many = Array.from({ length: 2500 }, (_, i) =>
      att(`a${String(i).padStart(5, '0')}`, `dep${i % 50}`, `Dep ${i % 50}`, sessions[i % 3].id, i % 4 !== 0)
    );
    const { client, log } = createFakeSupabase({ training_sessions: sessions, training_attendance: many });

    const res = await loadAthleteTrainingAttendance(client, { divisionIds: [] });

    const summary = res.ok ? res.data.summary : [];
    expect(summary).toHaveLength(50);
    expect(summary.reduce((s, r) => s + r.total, 0)).toBe(2500);
    expect(summary.reduce((s, r) => s + r.present, 0)).toBe(2500 - 625); // 1 de cada 4 ausente
    // 3 páginas de asistencia: 0-999, 1000-1999, 2000-2999 (esta llega incompleta y corta el ciclo).
    expect(log.filter((q) => q.table === 'training_attendance').map((q) => q.range)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('el simulador sí corta en 1000 sin paginar (control del test anterior)', async () => {
    const { client } = createFakeSupabase({ t: Array.from({ length: 2500 }, (_, i) => ({ id: i })) });
    const { data } = await client.from('t').select('id');
    expect(data).toHaveLength(MAX_ROWS);
  });

  it('si la base devuelve error, lo muestra en vez de dar un reporte vacío', async () => {
    const { client } = createFakeSupabase(baseDb(), { failTables: ['training_attendance'] });
    await expect(loadAthleteTrainingAttendance(client, { divisionIds: [] })).rejects.toThrow('fallo simulado');
  });

  it.each(['coach', 'scorekeeper', 'deportista'])('solo el admin puede verlo (%s no)', async (role) => {
    asRole(role);
    const { client } = createFakeSupabase(baseDb());
    expect(await loadAthleteTrainingAttendance(client, { divisionIds: [] })).toEqual({ ok: false, reason: 'unauthorized' });
  });
});

describe('loadCoachTrainingAttendance', () => {
  const coachDb = (): FakeDb => ({
    training_session_coaches: [
      { coach_id: 'c1', training_session_id: 's1', people: { full_name: 'Coach Uno' }, training_sessions: sessions[0] },
      { coach_id: 'c1', training_session_id: 's3', people: { full_name: 'Coach Uno' }, training_sessions: sessions[2] },
      { coach_id: 'c2', training_session_id: 's2', people: { full_name: 'Coach Dos' }, training_sessions: sessions[1] },
    ],
  });

  it('cuenta sesiones por entrenador, el que más asistió primero', async () => {
    const { client } = createFakeSupabase(coachDb());
    const res = await loadCoachTrainingAttendance(client, {});
    expect(res.ok && res.data.summary).toEqual([
      { coachId: 'c1', fullName: 'Coach Uno', sessionsPresent: 2 },
      { coachId: 'c2', fullName: 'Coach Dos', sessionsPresent: 1 },
    ]);
  });

  it('filtra por fechas y arma el detalle del entrenador elegido', async () => {
    const { client } = createFakeSupabase(coachDb());
    const res = await loadCoachTrainingAttendance(client, { dateFrom: '2026-11-01', coachId: 'c1' });
    // Empate a 1 sesión: desempata por nombre (Dos antes que Uno).
    expect(res.ok && res.data.summary).toEqual([
      { coachId: 'c2', fullName: 'Coach Dos', sessionsPresent: 1 },
      { coachId: 'c1', fullName: 'Coach Uno', sessionsPresent: 1 },
    ]);
    expect(res.ok && res.data.detail).toEqual([{ id: 's3', scheduledAt: sessions[2].scheduled_at, divisionNames: 'U10, U8' }]);
    expect(res.ok && res.data.meta.coachName).toBe('Coach Uno');
  });
});

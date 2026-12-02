import type { SupabaseClient } from '@supabase/supabase-js';
import { getActiveMembership } from '@/lib/auth/activeMembership';
import type { LoadResult } from './matchBoxScore';

// Loader compartido por la página /dashboard/admin/training y sus 4 rutas de
// exportación (pdf/excel x deportistas/entrenadores) -- así el archivo
// descargado siempre refleja EXACTAMENTE los mismos filtros/datos que la
// pantalla, sin duplicar la lógica de consulta en cada endpoint.

type SessionRow = {
  id: string;
  scheduled_at: string;
  training_session_divisions: { division_id: string; divisions: { name: string } | null }[];
};

type AttendanceRow = {
  id: string;
  athlete_id: string;
  training_session_id: string;
  present: boolean;
  athlete_profiles: { full_name: string } | null;
};

type CoachAttendanceRow = {
  coach_id: string;
  training_session_id: string;
  people: { full_name: string } | null;
  training_sessions: {
    scheduled_at: string;
    training_session_divisions: { divisions: { name: string } | null }[];
  } | null;
};

// PostgREST (Supabase) devuelve como máximo 1000 filas por consulta y corta
// el resto EN SILENCIO -- sin error, los totales y porcentajes simplemente
// salen mal. training_attendance crece ~190 filas/mes, así que este reporte
// sin filtro de fecha pasa ese tope en pocos meses. fetchAllRows pide
// bloques consecutivos con .range() hasta que un bloque llega incompleto.
// La consulta debe venir con un .order() estable (por clave única) para que
// los bloques no se solapen ni se salten filas entre una página y otra.
export const PAGE_SIZE = 1000;

async function fetchAllRows<T>(
  buildQuery: () => {
    range: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
  }
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    // Mismo cast que hacía .returns<T[]>() antes: el cliente no tiene tipos
    // generados de la BD, así que infiere los joins como arreglos.
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

async function requireAdmin(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>
): Promise<LoadResult<true>> {
  const membership = await getActiveMembership(supabase);
  if (!membership) return { ok: false, reason: 'unauthorized' };
  if (membership.role !== 'admin') return { ok: false, reason: 'unauthorized' };

  return { ok: true, data: true };
}

export type AthleteAttendanceSummaryRow = { athleteId: string; fullName: string; total: number; present: number; pct: number };
export type AthleteAttendanceDetailRow = { id: string; scheduledAt: string; divisionNames: string; present: boolean };

export type AthleteTrainingAttendanceData = {
  summary: AthleteAttendanceSummaryRow[];
  detail: AthleteAttendanceDetailRow[]; // solo se llena cuando se filtra por un deportista puntual
  meta: { dateFrom?: string; dateTo?: string; divisionNames: string[]; athleteName?: string };
};

export async function loadAthleteTrainingAttendance(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  filters: { divisionIds: string[]; dateFrom?: string; dateTo?: string; athleteId?: string }
): Promise<LoadResult<AthleteTrainingAttendanceData>> {
  const adminCheck = await requireAdmin(supabase);
  if (!adminCheck.ok) return adminCheck;

  const { divisionIds, dateFrom, dateTo, athleteId } = filters;

  const sessionsData = await fetchAllRows<SessionRow>(() => {
    let q = supabase
      .from('training_sessions')
      .select('id, scheduled_at, training_session_divisions(division_id, divisions(name))');
    if (dateFrom) q = q.gte('scheduled_at', `${dateFrom}T00:00:00`);
    if (dateTo) q = q.lte('scheduled_at', `${dateTo}T23:59:59`);
    return q.order('id');
  });

  let sessions = sessionsData;
  if (divisionIds.length > 0) {
    sessions = sessions.filter((s) => s.training_session_divisions.some((d) => divisionIds.includes(d.division_id)));
  }
  const sessionById = new Map(sessions.map((s) => [s.id, s]));

  // El rango de fechas se filtra en la base vía el join con training_sessions
  // (en vez de mandar la lista de IDs de sesión en un .in(), que con cientos
  // de sesiones vuelve la URL demasiado larga). La división no se puede
  // filtrar igual de fácil (relación muchos-a-muchos), así que se descartan
  // aquí las filas de sesiones que no quedaron en sessionById.
  let attendanceRows: AttendanceRow[] = [];
  if (sessions.length > 0) {
    const fetched = await fetchAllRows<AttendanceRow>(() => {
      let q = supabase
        .from('training_attendance')
        .select('id, athlete_id, training_session_id, present, athlete_profiles(full_name), training_sessions!inner(scheduled_at)');
      if (dateFrom) q = q.gte('training_sessions.scheduled_at', `${dateFrom}T00:00:00`);
      if (dateTo) q = q.lte('training_sessions.scheduled_at', `${dateTo}T23:59:59`);
      if (athleteId) q = q.eq('athlete_id', athleteId);
      return q.order('id');
    });
    attendanceRows = fetched.filter((row) => sessionById.has(row.training_session_id));
  }

  const aggMap = new Map<string, AthleteAttendanceSummaryRow>();
  for (const row of attendanceRows) {
    if (!aggMap.has(row.athlete_id)) {
      aggMap.set(row.athlete_id, { athleteId: row.athlete_id, fullName: row.athlete_profiles?.full_name ?? '—', total: 0, present: 0, pct: 0 });
    }
    const agg = aggMap.get(row.athlete_id)!;
    agg.total += 1;
    if (row.present) agg.present += 1;
  }
  const summary = [...aggMap.values()]
    .map((a) => ({ ...a, pct: a.total > 0 ? Math.round((a.present / a.total) * 100) : 0 }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const detail = attendanceRows
    .map((row) => {
      const session = sessionById.get(row.training_session_id);
      return {
        id: row.id,
        scheduledAt: session?.scheduled_at ?? '',
        divisionNames: (session?.training_session_divisions ?? [])
          .map((d) => d.divisions?.name)
          .filter(Boolean)
          .join(', '),
        present: row.present,
      };
    })
    // Desempate por división: dos sesiones a la misma hora (p. ej. U8 y U10
    // en paralelo) salían en el orden arbitrario que devolviera la base.
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt) || a.divisionNames.localeCompare(b.divisionNames));

  const divisionNames = (
    [...new Set(sessions.flatMap((s) => s.training_session_divisions.map((d) => d.divisions?.name).filter(Boolean)))] as string[]
  ).sort((a, b) => a.localeCompare(b));
  const athleteName = athleteId ? summary.find((a) => a.athleteId === athleteId)?.fullName ?? attendanceRows[0]?.athlete_profiles?.full_name : undefined;

  return {
    ok: true,
    data: { summary, detail: athleteId ? detail : [], meta: { dateFrom, dateTo, divisionNames, athleteName } },
  };
}

export type CoachAttendanceSummaryRow = { coachId: string; fullName: string; sessionsPresent: number };
export type CoachAttendanceDetailRow = { id: string; scheduledAt: string; divisionNames: string };

export type CoachTrainingAttendanceData = {
  summary: CoachAttendanceSummaryRow[];
  detail: CoachAttendanceDetailRow[]; // solo se llena cuando se filtra por un entrenador puntual
  meta: { dateFrom?: string; dateTo?: string; coachName?: string };
};

export async function loadCoachTrainingAttendance(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  filters: { dateFrom?: string; dateTo?: string; coachId?: string }
): Promise<LoadResult<CoachTrainingAttendanceData>> {
  const adminCheck = await requireAdmin(supabase);
  if (!adminCheck.ok) return adminCheck;

  const { dateFrom, dateTo, coachId } = filters;

  // Sin filtro de división a propósito -- un entrenador no pertenece a una
  // división particular en una sesión (puede supervisar varias a la vez),
  // así que el panel de entrenadores solo respeta el rango de fechas
  // (compartido con el panel de deportistas), nunca la división elegida ahí.
  const rows = await fetchAllRows<CoachAttendanceRow>(() => {
    let q = supabase
      .from('training_session_coaches')
      .select(
        'coach_id, training_session_id, people(full_name), training_sessions!inner(scheduled_at, training_session_divisions(divisions(name)))'
      );
    if (dateFrom) q = q.gte('training_sessions.scheduled_at', `${dateFrom}T00:00:00`);
    if (dateTo) q = q.lte('training_sessions.scheduled_at', `${dateTo}T23:59:59`);
    // (training_session_id, coach_id) es la clave de la tabla: orden estable.
    return q.order('training_session_id').order('coach_id');
  });

  const aggMap = new Map<string, CoachAttendanceSummaryRow>();
  for (const row of rows) {
    if (!aggMap.has(row.coach_id)) {
      aggMap.set(row.coach_id, { coachId: row.coach_id, fullName: row.people?.full_name ?? '—', sessionsPresent: 0 });
    }
    aggMap.get(row.coach_id)!.sessionsPresent += 1;
  }
  // Empate en número de sesiones: por nombre, para que el orden no dependa de
  // cómo devuelva las filas la base.
  const summary = [...aggMap.values()].sort(
    (a, b) => b.sessionsPresent - a.sessionsPresent || a.fullName.localeCompare(b.fullName)
  );

  const detail = rows
    .filter((row) => row.coach_id === coachId)
    .map((row) => ({
      id: row.training_session_id,
      scheduledAt: row.training_sessions?.scheduled_at ?? '',
      divisionNames: (row.training_sessions?.training_session_divisions ?? [])
        .map((d) => d.divisions?.name)
        .filter(Boolean)
        .join(', '),
    }))
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));

  const coachName = coachId ? summary.find((c) => c.coachId === coachId)?.fullName ?? rows.find((r) => r.coach_id === coachId)?.people?.full_name : undefined;

  return {
    ok: true,
    data: { summary, detail: coachId ? detail : [], meta: { dateFrom, dateTo, coachName } },
  };
}

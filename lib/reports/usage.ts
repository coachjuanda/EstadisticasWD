// Reporte de uso de la app por persona. Sale de lo que ya se guarda: el
// último ingreso de cada cuenta (auth.users.last_sign_in_at) y lo que cada
// quien ha registrado (evaluaciones, entrenamientos, encuestas, estadísticas
// de partido). No hay registro de visitas a pantallas.
//
// "Última actividad" toma la fecha más reciente entre el ingreso y lo que la
// persona guardó: quien deja la sesión abierta no vuelve a "ingresar", pero
// sí aparece activo cuando guarda algo.

export type UsageStatus = 'activo' | 'reciente' | 'inactivo' | 'nunca';

export type UsagePerson = {
  id: string;
  fullName: string;
  roles: string[];
  mustChangePassword: boolean;
};

export type UsageActivity = {
  personId: string;
  kind: 'evaluation' | 'training' | 'survey';
  at: string | null;
};

export type UsageRow = UsagePerson & {
  lastSignInAt: string | null;
  lastActivityAt: string | null;
  status: UsageStatus;
  evaluations: number;
  trainings: number;
  surveys: number;
  stats: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function latest(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return new Date(a) > new Date(b) ? a : b;
}

export function usageStatus(lastActivityAt: string | null, now: Date): UsageStatus {
  if (!lastActivityAt) return 'nunca';
  const days = (now.getTime() - new Date(lastActivityAt).getTime()) / DAY_MS;
  if (days <= 7) return 'activo';
  if (days <= 30) return 'reciente';
  return 'inactivo';
}

export function buildUsageRows(input: {
  people: UsagePerson[];
  lastSignIns: Map<string, string | null>;
  activities: UsageActivity[];
  statsByPerson: Map<string, number>;
  now: Date;
}): UsageRow[] {
  const rows = new Map<string, UsageRow>();
  for (const p of input.people) {
    const lastSignInAt = input.lastSignIns.get(p.id) ?? null;
    rows.set(p.id, {
      ...p,
      lastSignInAt,
      lastActivityAt: lastSignInAt,
      status: 'nunca',
      evaluations: 0,
      trainings: 0,
      surveys: 0,
      stats: input.statsByPerson.get(p.id) ?? 0,
    });
  }

  for (const a of input.activities) {
    const row = rows.get(a.personId);
    if (!row) continue;
    if (a.kind === 'evaluation') row.evaluations++;
    else if (a.kind === 'training') row.trainings++;
    else row.surveys++;
    row.lastActivityAt = latest(row.lastActivityAt, a.at);
  }

  const list = Array.from(rows.values());
  for (const row of list) row.status = usageStatus(row.lastActivityAt, input.now);

  // Lo más reciente arriba; quienes nunca han entrado al final, por nombre.
  return list.sort((a, b) => {
    if (a.lastActivityAt && b.lastActivityAt) {
      return new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime();
    }
    if (a.lastActivityAt) return -1;
    if (b.lastActivityAt) return 1;
    return a.fullName.localeCompare(b.fullName);
  });
}

export function summarizeUsage(rows: UsageRow[]) {
  return {
    total: rows.length,
    activo: rows.filter((r) => r.status === 'activo').length,
    ultimoMes: rows.filter((r) => r.status === 'activo' || r.status === 'reciente').length,
    algunaVez: rows.filter((r) => r.status !== 'nunca').length,
    nunca: rows.filter((r) => r.status === 'nunca').length,
    sinCambiarClave: rows.filter((r) => r.mustChangePassword).length,
  };
}

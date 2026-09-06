export type UrgencySortable = { status: string; scheduled_at: string };

// Mismo criterio en las 3 pantallas que listan partidos con este patrón
// (scorekeeper, admin, coach): en vivo primero (lo más urgente, hay que
// volver a terminarlo), luego programado por fecha más próxima primero (lo
// que sigue), y al final finalizado por fecha más reciente primero (ya no
// requiere acción, pero lo recién cerrado es lo más probable de revisar).
const STATUS_RANK: Record<string, number> = { en_vivo: 0, programado: 1, finalizado: 2 };

export function compareMatchesByUrgency<T extends UrgencySortable>(a: T, b: T): number {
  const rankDiff = (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3);
  if (rankDiff !== 0) return rankDiff;
  return a.status === 'finalizado'
    ? b.scheduled_at.localeCompare(a.scheduled_at)
    : a.scheduled_at.localeCompare(b.scheduled_at);
}

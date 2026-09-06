export const MATCH_STATUS_LABELS: Record<string, string> = {
  programado: 'Programado',
  en_vivo: 'En vivo',
  finalizado: 'Finalizado',
};

export function matchStatusBadgeClass(status: string): string {
  if (status === 'programado') return 'rounded-full bg-neutral-200 px-2 py-0.5 text-xs text-neutral-600';
  if (status === 'en_vivo') return 'rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700';
  return 'rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700';
}

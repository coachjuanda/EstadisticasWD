export type DayGroup<T> = { dateKey: string; matches: T[] };

// Agrupa preservando el orden de entrada (igual que groupMatchesByTournament)
// -- si la lista de entrada ya viene ordenada por compareMatchesByUrgency,
// los grupos de día heredan ese mismo orden de prioridad.
export function groupMatchesByDay<T extends { scheduled_at: string }>(matches: T[]): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  const byKey = new Map<string, DayGroup<T>>();
  for (const m of matches) {
    const dateKey = m.scheduled_at.slice(0, 10);
    let group = byKey.get(dateKey);
    if (!group) {
      group = { dateKey, matches: [] };
      byKey.set(dateKey, group);
      groups.push(group);
    }
    group.matches.push(m);
  }
  return groups;
}

export function formatDayHeading(dateKey: string): string {
  const label = new Date(`${dateKey}T00:00:00`).toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

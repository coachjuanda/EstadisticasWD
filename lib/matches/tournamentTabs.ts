import type { TournamentGroup } from './groupByTournament';

// Sin pestaña explícita en la URL, arranca en el torneo más relevante
// (mismo criterio que antes abría ese acordeón por default) en vez de
// "Todos" -- es la vista que alguien revisando su lista quiere ver primero.
// tournamentParam === '' es "Todos" elegido a propósito (pestaña Todos);
// tournamentParam === undefined es "todavía no tocó ninguna pestaña".
export function resolveTournamentSelection<T>(
  tournamentGroups: TournamentGroup<T>[],
  defaultOpenIdx: number,
  tournamentParam: string | undefined
) {
  const defaultTournamentId = tournamentGroups[defaultOpenIdx]?.tournamentId;
  const selectedTournamentId = tournamentParam !== undefined ? tournamentParam : defaultTournamentId;
  const isAllSelected = selectedTournamentId === '' || selectedTournamentId === undefined;
  return { defaultTournamentId, selectedTournamentId, isAllSelected };
}

// Arma el href de una pestaña de torneo preservando el resto de filtros
// activos en la URL (estado, fechas, y cualquier filtro extra propio del rol
// como "equipo" en admin) -- solo cambia tournament_id.
export function buildTournamentTabHref(
  basePath: string,
  currentParams: { status?: string; date_from?: string; date_to?: string; [extra: string]: string | undefined },
  tournamentId: string
): string {
  const { status, ...rest } = currentParams;
  const usp = new URLSearchParams();
  // status puede valer '' a propósito (pestaña "Todos" de Estado) -- se fija
  // aparte porque el resto de filtros SÍ deben omitirse cuando están vacíos.
  if (status !== undefined) usp.set('status', status);
  for (const [key, value] of Object.entries(rest)) {
    if (value) usp.set(key, value);
  }
  usp.set('tournament_id', tournamentId);
  return `${basePath}?${usp.toString()}`;
}

// "¿Hay algún filtro base (estado/fecha/torneo) distinto del default?" --
// cada página le suma sus propios filtros extra (ej. admin.team_id) con ||.
export function isBaseMatchFilterActive({
  statusParam,
  dateFrom,
  dateTo,
  tournamentParam,
  defaultTournamentId,
}: {
  statusParam: string | undefined;
  dateFrom: string | undefined;
  dateTo: string | undefined;
  tournamentParam: string | undefined;
  defaultTournamentId: string | undefined;
}): boolean {
  return (
    (statusParam !== undefined && statusParam !== 'active') ||
    !!dateFrom ||
    !!dateTo ||
    (tournamentParam !== undefined && tournamentParam !== defaultTournamentId)
  );
}

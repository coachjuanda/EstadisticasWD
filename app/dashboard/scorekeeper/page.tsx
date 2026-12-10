import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { groupMatchesByTournament, indexOfMostRecentGroup } from '@/lib/matches/groupByTournament';
import { groupMatchesByDay, formatDayHeading } from '@/lib/matches/groupByDay';
import { compareMatchesByUrgency } from '@/lib/matches/sortByUrgency';
import { resolveTournamentSelection, buildTournamentTabHref, isBaseMatchFilterActive } from '@/lib/matches/tournamentTabs';
import { MatchCard, type MatchCardData } from '../MatchCard';
import { MatchStatusDateFilters } from '../MatchStatusDateFilters';
import { TournamentPills } from '../TournamentPills';

type MatchRow = MatchCardData & { tournament_id: string };

const BASE_PATH = '/dashboard/scorekeeper';

export default async function ScorekeeperHomePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; date_from?: string; date_to?: string; tournament_id?: string }>;
}) {
  const {
    status: statusParam,
    date_from: dateFromFilter,
    date_to: dateToFilter,
    tournament_id: tournamentParam,
  } = await searchParams;
  // Sin filtro explícito, arranca mostrando solo lo que todavía requiere
  // acción del scorekeeper (programado + en vivo) -- lo finalizado de hace
  // meses no debería mezclarse con lo de hoy a menos que lo pida.
  const statusFilter = statusParam ?? 'active';

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // El filtro de torneo (pestañas) se aplica después, en memoria -- primero
  // se necesita la lista completa (solo con estado/fechas aplicados) para
  // saber qué pestañas mostrar y con qué conteo cada una.
  let matchesQuery = supabase
    .from('matches')
    .select('id, scheduled_at, location, away_team_name, status, tournament_id, teams(name), tournaments(name)')
    .eq('scorekeeper_id', user!.id);

  if (statusFilter === 'active') {
    matchesQuery = matchesQuery.in('status', ['programado', 'en_vivo']);
  } else if (statusFilter) {
    matchesQuery = matchesQuery.eq('status', statusFilter);
  }
  if (dateFromFilter) matchesQuery = matchesQuery.gte('scheduled_at', `${dateFromFilter}T00:00:00`);
  if (dateToFilter) matchesQuery = matchesQuery.lte('scheduled_at', `${dateToFilter}T23:59:59`);

  const { data: matches } = await matchesQuery.order('scheduled_at', { ascending: true }).returns<MatchRow[]>();

  const matchList = (matches ?? []).slice().sort(compareMatchesByUrgency);
  const tournamentGroups = groupMatchesByTournament(matchList);
  const defaultOpenIdx = indexOfMostRecentGroup(tournamentGroups);
  const { defaultTournamentId, selectedTournamentId, isAllSelected } = resolveTournamentSelection(
    tournamentGroups,
    defaultOpenIdx,
    tournamentParam
  );
  const displayedGroups = isAllSelected
    ? tournamentGroups
    : tournamentGroups.filter((g) => g.tournamentId === selectedTournamentId);
  // En "Todos" agrupamos por día en vez de por torneo -- con varios torneos
  // mezclados, lo que el scorekeeper necesita ver de un vistazo es "qué toca
  // hoy/pronto", no separado por torneo (para eso están las pestañas).
  const dayGroups = isAllSelected ? groupMatchesByDay(matchList) : [];

  const isFiltered = isBaseMatchFilterActive({
    statusParam,
    dateFrom: dateFromFilter,
    dateTo: dateToFilter,
    tournamentParam,
    defaultTournamentId,
  });

  return (
    <div className="mx-auto max-w-2xl p-6">
      <Link href="/dashboard" className="mb-4 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
      <h1 className="text-xl font-semibold text-neutral-900">Mis partidos</h1>

      <MatchStatusDateFilters
        basePath={BASE_PATH}
        statusValue={statusFilter}
        dateFrom={dateFromFilter}
        dateTo={dateToFilter}
        tournamentIdToPreserve={tournamentParam}
        isFiltered={isFiltered}
      />

      <TournamentPills
        groups={tournamentGroups}
        totalCount={matchList.length}
        isAllSelected={isAllSelected}
        selectedTournamentId={selectedTournamentId}
        buildHref={(tournamentId) =>
          buildTournamentTabHref(
            BASE_PATH,
            { status: statusParam, date_from: dateFromFilter, date_to: dateToFilter },
            tournamentId
          )
        }
      />

      <div className="mt-4 flex flex-col gap-4">
        {isAllSelected
          ? dayGroups.map((day) => (
              <div key={day.dateKey}>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  {formatDayHeading(day.dateKey)}
                </h2>
                <div className="flex flex-col gap-3">
                  {day.matches.map((m) => (
                    <MatchCard key={m.id} match={m} href={`${BASE_PATH}/${m.id}`} showTournament />
                  ))}
                </div>
              </div>
            ))
          : displayedGroups
              .flatMap((group) => group.matches)
              .map((m) => <MatchCard key={m.id} match={m} href={`${BASE_PATH}/${m.id}`} />)}
        {matchList.length === 0 && (
          <p className="text-sm text-neutral-500">
            {isFiltered ? 'No hay partidos con ese filtro.' : 'No tienes partidos asignados todavía.'}
          </p>
        )}
        {matchList.length > 0 && displayedGroups.length === 0 && (
          <p className="text-sm text-neutral-500">Sin partidos de este torneo con ese filtro.</p>
        )}
      </div>

      <Link href="/dashboard" className="mt-8 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
    </div>
  );
}

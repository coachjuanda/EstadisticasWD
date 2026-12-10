import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { groupMatchesByTournament, indexOfMostRecentGroup } from '@/lib/matches/groupByTournament';
import { groupMatchesByDay, formatDayHeading } from '@/lib/matches/groupByDay';
import { compareMatchesByUrgency } from '@/lib/matches/sortByUrgency';
import { resolveTournamentSelection, buildTournamentTabHref, isBaseMatchFilterActive } from '@/lib/matches/tournamentTabs';
import { MatchCard, type MatchCardData } from '../../MatchCard';
import { MatchStatusDateFilters } from '../../MatchStatusDateFilters';
import { TournamentPills } from '../../TournamentPills';

type MatchRow = MatchCardData & { tournament_id: string };

type RosterRow = {
  id: string;
  team_id: string;
  tournament_id: string;
  teams: { name: string } | null;
  tournaments: { name: string } | null;
};

const BASE_PATH = '/dashboard/coach/matches';

export default async function CoachMatchesPage({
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
  const statusFilter = statusParam ?? 'active';

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: coachTeams } = await supabase.from('coach_teams').select('team_id').eq('coach_id', user!.id);
  const teamIds = (coachTeams ?? []).map((t) => t.team_id);

  let matchesQuery = supabase
    .from('matches')
    .select('id, scheduled_at, location, away_team_name, status, tournament_id, teams(name), tournaments(name)')
    .in('home_team_id', teamIds);

  if (statusFilter === 'active') {
    matchesQuery = matchesQuery.in('status', ['programado', 'en_vivo']);
  } else if (statusFilter) {
    matchesQuery = matchesQuery.eq('status', statusFilter);
  }
  if (dateFromFilter) matchesQuery = matchesQuery.gte('scheduled_at', `${dateFromFilter}T00:00:00`);
  if (dateToFilter) matchesQuery = matchesQuery.lte('scheduled_at', `${dateToFilter}T23:59:59`);

  const [{ data: matches }, { data: rosters }] =
    teamIds.length > 0
      ? await Promise.all([
          matchesQuery.order('scheduled_at', { ascending: true }).returns<MatchRow[]>(),
          supabase
            .from('rosters')
            .select('id, team_id, tournament_id, teams(name), tournaments(name)')
            .in('team_id', teamIds)
            .returns<RosterRow[]>(),
        ])
      : [{ data: [] as MatchRow[] }, { data: [] as RosterRow[] }];

  const rosterList = rosters ?? [];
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
      <h1 className="text-xl font-semibold text-neutral-900">Mis equipos y partidos</h1>

      <h2 className="mt-6 text-sm font-semibold text-neutral-700">Resumen de equipo por torneo</h2>
      <div className="mt-2 flex flex-col gap-2">
        {rosterList.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-3 text-sm"
          >
            <span>
              {r.teams?.name ?? '—'} · {r.tournaments?.name ?? '—'}
            </span>
            <a href={`/dashboard/team-stats/${r.team_id}?tournament_id=${r.tournament_id}`} className="text-brand-blue hover:underline">
              Dashboard →
            </a>
          </div>
        ))}
        {rosterList.length === 0 && <p className="text-sm text-neutral-500">No tienes equipos asignados todavía.</p>}
      </div>

      <h2 className="mt-8 text-sm font-semibold text-neutral-700">Partidos</h2>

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
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  {formatDayHeading(day.dateKey)}
                </h3>
                <div className="flex flex-col gap-3">
                  {day.matches.map((m) => (
                    <MatchCard key={m.id} match={m} href={`/dashboard/reports/matches/${m.id}`} showTournament />
                  ))}
                </div>
              </div>
            ))
          : displayedGroups
              .flatMap((group) => group.matches)
              .map((m) => <MatchCard key={m.id} match={m} href={`/dashboard/reports/matches/${m.id}`} />)}
        {matchList.length === 0 && (
          <p className="text-sm text-neutral-500">
            {isFiltered ? 'No hay partidos con ese filtro.' : 'No hay partidos todavía.'}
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

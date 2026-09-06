import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { groupMatchesByTournament, indexOfMostRecentGroup } from '@/lib/matches/groupByTournament';

type MatchRow = {
  id: string;
  scheduled_at: string;
  location: string | null;
  away_team_name: string;
  status: string;
  tournament_id: string;
  teams: { name: string } | null;
  tournaments: { name: string } | null;
};

const STATUS_LABELS: Record<string, string> = {
  programado: 'Programado',
  en_vivo: 'En vivo',
  finalizado: 'Finalizado',
};

// Prioridad para el scorekeeper revisando su lista: un partido en vivo es lo
// más urgente (hay que volver a terminarlo), luego lo programado más próximo
// (lo que sigue), y al final lo finalizado (ya no requiere acción), con lo
// más reciente primero por si necesita corregir algo recién cerrado.
const STATUS_RANK: Record<string, number> = { en_vivo: 0, programado: 1, finalizado: 2 };

function compareForScorekeeper(a: MatchRow, b: MatchRow) {
  const rankDiff = (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3);
  if (rankDiff !== 0) return rankDiff;
  return a.status === 'finalizado'
    ? b.scheduled_at.localeCompare(a.scheduled_at)
    : a.scheduled_at.localeCompare(b.scheduled_at);
}

function MatchCard({ match: m, showTournament }: { match: MatchRow; showTournament?: boolean }) {
  return (
    <a
      href={`/dashboard/scorekeeper/${m.id}`}
      className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4 hover:border-brand-blue"
    >
      <div>
        <p className="font-medium text-neutral-900">
          {m.teams?.name ?? '—'} vs {m.away_team_name}
        </p>
        <p className="text-sm text-neutral-500">
          {new Date(m.scheduled_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
          {' · '}
          {m.location || 'sin cancha definida'}
          {showTournament && m.tournaments?.name ? ` · ${m.tournaments.name}` : ''}
        </p>
      </div>
      <span
        className={
          m.status === 'programado'
            ? 'rounded-full bg-neutral-200 px-2 py-0.5 text-xs text-neutral-600'
            : m.status === 'en_vivo'
              ? 'rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700'
              : 'rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700'
        }
      >
        {STATUS_LABELS[m.status] ?? m.status}
      </span>
    </a>
  );
}

type DayGroup = { dateKey: string; matches: MatchRow[] };

// Agrupa preservando el orden de entrada (igual que groupMatchesByTournament)
// -- como matchList ya viene ordenado por compareForScorekeeper, los grupos
// de día heredan ese mismo orden de prioridad (en_vivo / próximo / reciente).
function groupMatchesByDay(matches: MatchRow[]): DayGroup[] {
  const groups: DayGroup[] = [];
  const byKey = new Map<string, DayGroup>();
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

function formatDayHeading(dateKey: string) {
  const label = new Date(`${dateKey}T00:00:00`).toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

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

  const matchList = (matches ?? []).slice().sort(compareForScorekeeper);
  const tournamentGroups = groupMatchesByTournament(matchList);
  const defaultOpenIdx = indexOfMostRecentGroup(tournamentGroups);
  // Sin pestaña explícita, arranca en el torneo más relevante (mismo criterio
  // que antes abría ese acordeón por default) en vez de "Todos" -- es la
  // vista que un scorekeeper quiere ver primero al entrar.
  const defaultTournamentId = tournamentGroups[defaultOpenIdx]?.tournamentId;
  const selectedTournamentId = tournamentParam !== undefined ? tournamentParam : defaultTournamentId;
  const isAllSelected = selectedTournamentId === '' || selectedTournamentId === undefined;
  const displayedGroups = isAllSelected
    ? tournamentGroups
    : tournamentGroups.filter((g) => g.tournamentId === selectedTournamentId);
  // En "Todos" agrupamos por día en vez de por torneo -- con varios torneos
  // mezclados, lo que el scorekeeper necesita ver de un vistazo es "qué toca
  // hoy/pronto", no separado por torneo (para eso están las pestañas).
  const dayGroups = isAllSelected ? groupMatchesByDay(matchList) : [];

  function tabHref(tournamentId: string) {
    const params = new URLSearchParams();
    if (statusParam !== undefined) params.set('status', statusParam);
    if (dateFromFilter) params.set('date_from', dateFromFilter);
    if (dateToFilter) params.set('date_to', dateToFilter);
    params.set('tournament_id', tournamentId);
    return `/dashboard/scorekeeper?${params.toString()}`;
  }

  const isFiltered =
    (statusParam !== undefined && statusParam !== 'active') ||
    !!dateFromFilter ||
    !!dateToFilter ||
    (tournamentParam !== undefined && tournamentParam !== defaultTournamentId);

  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="text-xl font-semibold text-neutral-900">Mis partidos</h1>

      <form method="GET" className="mt-4 flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500" htmlFor="filter-status">
            Estado
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={statusFilter}
            className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
          >
            <option value="active">Programado + en vivo</option>
            <option value="programado">Programado</option>
            <option value="en_vivo">En vivo</option>
            <option value="finalizado">Finalizado</option>
            <option value="">Todos</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500" htmlFor="filter-date-from">
            Desde
          </label>
          <input
            id="filter-date-from"
            type="date"
            name="date_from"
            defaultValue={dateFromFilter ?? ''}
            className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500" htmlFor="filter-date-to">
            Hasta
          </label>
          <input
            id="filter-date-to"
            type="date"
            name="date_to"
            defaultValue={dateToFilter ?? ''}
            className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
        >
          Filtrar
        </button>
        {isFiltered && (
          <Link href="/dashboard/scorekeeper" className="text-sm text-neutral-500 hover:underline">
            Limpiar
          </Link>
        )}
      </form>

      {tournamentGroups.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href={tabHref('')}
            className={
              isAllSelected
                ? 'rounded-full bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white'
                : 'rounded-full border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100'
            }
          >
            Todos <span className="opacity-70">({matchList.length})</span>
          </Link>
          {tournamentGroups.map((group) => {
            const isActive = !isAllSelected && group.tournamentId === selectedTournamentId;
            return (
              <Link
                key={group.tournamentId}
                href={tabHref(group.tournamentId)}
                className={
                  isActive
                    ? 'rounded-full bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white'
                    : 'rounded-full border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100'
                }
              >
                {group.tournamentName} <span className="opacity-70">({group.matches.length})</span>
              </Link>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-4">
        {isAllSelected
          ? dayGroups.map((day) => (
              <div key={day.dateKey}>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  {formatDayHeading(day.dateKey)}
                </h2>
                <div className="flex flex-col gap-3">
                  {day.matches.map((m) => (
                    <MatchCard key={m.id} match={m} showTournament />
                  ))}
                </div>
              </div>
            ))
          : displayedGroups.flatMap((group) => group.matches).map((m) => <MatchCard key={m.id} match={m} />)}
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

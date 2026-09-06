import Link from 'next/link';
import type { TournamentGroup } from '@/lib/matches/groupByTournament';

function pillClass(active: boolean) {
  return active
    ? 'rounded-full bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white'
    : 'rounded-full border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100';
}

// Pestañas de torneo (reemplaza los acordeones apilados): un botón por
// torneo + "Todos", con conteo, para que la diferencia entre torneos sea
// evidente de un vistazo -- mismo componente en scorekeeper, admin y coach.
export function TournamentPills<T>({
  groups,
  totalCount,
  isAllSelected,
  selectedTournamentId,
  buildHref,
}: {
  groups: TournamentGroup<T>[];
  totalCount: number;
  isAllSelected: boolean;
  selectedTournamentId: string | undefined;
  buildHref: (tournamentId: string) => string;
}) {
  if (groups.length === 0) return null;

  return (
    <div className="mt-6 flex flex-wrap gap-2">
      <Link href={buildHref('')} className={pillClass(isAllSelected)}>
        Todos <span className="opacity-70">({totalCount})</span>
      </Link>
      {groups.map((group) => {
        const isActive = !isAllSelected && group.tournamentId === selectedTournamentId;
        return (
          <Link key={group.tournamentId} href={buildHref(group.tournamentId)} className={pillClass(isActive)}>
            {group.tournamentName} <span className="opacity-70">({group.matches.length})</span>
          </Link>
        );
      })}
    </div>
  );
}

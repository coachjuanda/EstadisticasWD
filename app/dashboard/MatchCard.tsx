import { MATCH_STATUS_LABELS, matchStatusBadgeClass } from '@/lib/matches/status';

export type MatchCardData = {
  id: string;
  scheduled_at: string;
  location: string | null;
  away_team_name: string;
  status: string;
  teams: { name: string } | null;
  tournaments: { name: string } | null;
};

// Tarjeta de partido compartida entre scorekeeper y coach (ambas listas son
// solo de lectura, un link -- admin no la usa porque su fila tiene botones
// de acción y un modo de edición inline propios).
export function MatchCard({
  match,
  href,
  showTournament,
}: {
  match: MatchCardData;
  href: string;
  showTournament?: boolean;
}) {
  return (
    <a
      href={href}
      className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4 hover:border-brand-blue"
    >
      <div>
        <p className="font-medium text-neutral-900">
          {match.teams?.name ?? '—'} vs {match.away_team_name}
        </p>
        <p className="text-sm text-neutral-500">
          {new Date(match.scheduled_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
          {' · '}
          {match.location || 'sin cancha definida'}
          {showTournament && match.tournaments?.name ? ` · ${match.tournaments.name}` : ''}
        </p>
      </div>
      <span className={matchStatusBadgeClass(match.status)}>{MATCH_STATUS_LABELS[match.status] ?? match.status}</span>
    </a>
  );
}

import { viewAsBase } from '@/lib/auth/viewAs';
import { SEASON_PARAM, resolveSeason } from '@/lib/seasons';
import { AthleteEvaluationsView } from '../../../../athlete/AthleteViews';

export default async function ViewAsEvaluationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ athleteId: string }>;
  searchParams: Promise<{ temporada?: string }>;
}) {
  const { athleteId } = await params;
  const { temporada } = await searchParams;
  const back = encodeURIComponent(`${viewAsBase(athleteId)}/evaluations`);
  return (
    <AthleteEvaluationsView
      athleteId={athleteId}
      backHref={viewAsBase(athleteId)}
      reportHref={(id) => `/dashboard/evaluations/${id}?back=${back}`}
      season={resolveSeason(temporada)!}
      seasonHref={(s) => `${viewAsBase(athleteId)}/evaluations?${SEASON_PARAM}=${s}`}
    />
  );
}

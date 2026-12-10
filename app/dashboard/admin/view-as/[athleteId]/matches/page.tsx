import { viewAsBase } from '@/lib/auth/viewAs';
import { SEASON_PARAM, resolveSeason } from '@/lib/seasons';
import { AthleteMatchesView } from '../../../../athlete/AthleteViews';

export default async function ViewAsMatchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ athleteId: string }>;
  searchParams: Promise<{ temporada?: string }>;
}) {
  const { athleteId } = await params;
  const { temporada } = await searchParams;
  return (
    <AthleteMatchesView
      athleteId={athleteId}
      backHref={viewAsBase(athleteId)}
      season={resolveSeason(temporada)!}
      seasonHref={(s) => `${viewAsBase(athleteId)}/matches?${SEASON_PARAM}=${s}`}
    />
  );
}

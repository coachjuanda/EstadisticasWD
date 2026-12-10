import { viewAsBase } from '@/lib/auth/viewAs';
import { SEASON_PARAM, resolveSeason } from '@/lib/seasons';
import { AthleteSurveysView } from '../../../../athlete/AthleteViews';

export default async function ViewAsSurveysPage({
  params,
  searchParams,
}: {
  params: Promise<{ athleteId: string }>;
  searchParams: Promise<{ temporada?: string }>;
}) {
  const { athleteId } = await params;
  const { temporada } = await searchParams;
  const season = resolveSeason(temporada)!;
  const base = viewAsBase(athleteId);
  return (
    <AthleteSurveysView
      athleteId={athleteId}
      backHref={base}
      season={season}
      surveyHref={(id) => `${base}/surveys/${id}?${SEASON_PARAM}=${season}`}
      seasonHref={(s) => `${base}/surveys?${SEASON_PARAM}=${s}`}
    />
  );
}

import { createClient } from '@/lib/supabase/server';
import { SEASON_PARAM, resolveSeason } from '@/lib/seasons';
import { AthleteSurveysView } from '../AthleteViews';

export default async function AthleteSurveysPage({ searchParams }: { searchParams: Promise<{ temporada?: string }> }) {
  const { temporada } = await searchParams;
  const season = resolveSeason(temporada)!;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AthleteSurveysView
      athleteId={user!.id}
      backHref="/dashboard"
      season={season}
      surveyHref={(id) => `/dashboard/athlete/surveys/${id}?${SEASON_PARAM}=${season}`}
      seasonHref={(s) => `/dashboard/athlete/surveys?${SEASON_PARAM}=${s}`}
    />
  );
}

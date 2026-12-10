import { createClient } from '@/lib/supabase/server';
import { SEASON_PARAM, resolveSeason } from '@/lib/seasons';
import { AthleteEvaluationsView } from '../AthleteViews';

export default async function AthleteEvaluationsPage({
  searchParams,
}: {
  searchParams: Promise<{ temporada?: string }>;
}) {
  const { temporada } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AthleteEvaluationsView
      athleteId={user!.id}
      backHref="/dashboard"
      reportHref={(id) => `/dashboard/evaluations/${id}`}
      season={resolveSeason(temporada)!}
      seasonHref={(s) => `/dashboard/athlete/evaluations?${SEASON_PARAM}=${s}`}
    />
  );
}

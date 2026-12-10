import { createClient } from '@/lib/supabase/server';
import { SEASON_PARAM, resolveSeason } from '@/lib/seasons';
import { AthleteMatchesView } from '../AthleteViews';

export default async function AthleteMatchesPage({ searchParams }: { searchParams: Promise<{ temporada?: string }> }) {
  const { temporada } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AthleteMatchesView
      athleteId={user!.id}
      backHref="/dashboard"
      season={resolveSeason(temporada)!}
      seasonHref={(s) => `/dashboard/athlete/matches?${SEASON_PARAM}=${s}`}
    />
  );
}

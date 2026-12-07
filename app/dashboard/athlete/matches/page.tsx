import { createClient } from '@/lib/supabase/server';
import { AthleteMatchesView } from '../AthleteViews';

export default async function AthleteMatchesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return <AthleteMatchesView athleteId={user!.id} backHref="/dashboard" />;
}

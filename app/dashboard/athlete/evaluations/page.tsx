import { createClient } from '@/lib/supabase/server';
import { AthleteEvaluationsView } from '../AthleteViews';

export default async function AthleteEvaluationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AthleteEvaluationsView
      athleteId={user!.id}
      backHref="/dashboard"
      reportHref={(id) => `/dashboard/evaluations/${id}`}
    />
  );
}

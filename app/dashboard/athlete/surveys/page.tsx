import { createClient } from '@/lib/supabase/server';
import { AthleteSurveysView } from '../AthleteViews';

export default async function AthleteSurveysPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AthleteSurveysView
      athleteId={user!.id}
      backHref="/dashboard"
      surveyHref={(id) => `/dashboard/athlete/surveys/${id}`}
    />
  );
}

import { viewAsBase } from '@/lib/auth/viewAs';
import { AthleteSurveysView } from '../../../../athlete/AthleteViews';

export default async function ViewAsSurveysPage({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  return (
    <AthleteSurveysView
      athleteId={athleteId}
      backHref={viewAsBase(athleteId)}
      surveyHref={(id) => `${viewAsBase(athleteId)}/surveys/${id}`}
    />
  );
}

import { viewAsBase } from '@/lib/auth/viewAs';
import { AthleteEvaluationsView } from '../../../../athlete/AthleteViews';

export default async function ViewAsEvaluationsPage({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  const back = encodeURIComponent(`${viewAsBase(athleteId)}/evaluations`);
  return (
    <AthleteEvaluationsView
      athleteId={athleteId}
      backHref={viewAsBase(athleteId)}
      reportHref={(id) => `/dashboard/evaluations/${id}?back=${back}`}
    />
  );
}

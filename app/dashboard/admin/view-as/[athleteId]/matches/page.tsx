import { viewAsBase } from '@/lib/auth/viewAs';
import { AthleteMatchesView } from '../../../../athlete/AthleteViews';

export default async function ViewAsMatchesPage({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  return <AthleteMatchesView athleteId={athleteId} backHref={viewAsBase(athleteId)} />;
}

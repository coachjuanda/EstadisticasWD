import { createClient } from '@/lib/supabase/server';
import { loadViewAsAthlete, viewAsBase } from '@/lib/auth/viewAs';
import { AthleteHomeLinks } from '../../../athlete/AthleteViews';

// Mismo inicio que ve el deportista en /dashboard.
export default async function ViewAsHomePage({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  const supabase = await createClient();
  const athlete = await loadViewAsAthlete(supabase, athleteId);
  const base = viewAsBase(athleteId);

  return (
    <div className="flex justify-center px-4 py-12 text-center">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Bienvenido, {athlete?.fullName}</h1>
        <p className="mt-2 text-sm text-neutral-500">Rol: deportista</p>
        <AthleteHomeLinks
          basePath={base}
          profileHref={`/dashboard/reports/athletes/${athleteId}?back=${encodeURIComponent(base)}`}
        />
      </div>
    </div>
  );
}

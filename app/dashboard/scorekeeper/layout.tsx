import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveMembership } from '@/lib/auth/activeMembership';

// También deja pasar al admin -- no solo al scorekeeper -- porque
// /dashboard/scorekeeper/[matchId] es la pantalla de captura en vivo que el
// admin reutiliza para corregir un partido que reabrió (ver "Reabrir
// partido" en admin/matches y el box score). El permiso real de qué
// partido puntual puede tocar cada quien vive en cada página/acción de
// abajo, no acá -- esto solo decide quién puede entrar a la sección.
export default async function ScorekeeperLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const membership = await getActiveMembership(supabase);

  if (!membership) redirect('/login');
  if (membership.role !== 'scorekeeper' && membership.role !== 'admin') {
    redirect('/dashboard?error=unauthorized');
  }

  return <div className="min-h-full flex-1 bg-neutral-50">{children}</div>;
}

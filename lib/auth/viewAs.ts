import type { SupabaseClient } from '@supabase/supabase-js';

// "Ver como deportista": el admin navega las pantallas del deportista en
// solo lectura. Las rutas viven bajo /dashboard/admin/view-as/<id> (el
// layout de admin ya exige rol admin) y RLS acota todo al club del admin.

export const viewAsBase = (athleteId: string) => `/dashboard/admin/view-as/${athleteId}`;

// Las páginas compartidas (perfil, reporte de evaluación) aceptan ?back=
// para volver a la vista del admin. Solo se acepta una ruta de view-as, para
// que el parámetro no sirva para mandar a nadie a otro lado.
export function safeViewAsBack(back: string | undefined): string | null {
  return back && /^\/dashboard\/admin\/view-as\/[0-9a-f-]{36}(\/[a-z-]*)*$/.test(back) ? back : null;
}

export async function loadViewAsAthlete(
  supabase: SupabaseClient,
  athleteId: string
): Promise<{ id: string; fullName: string } | null> {
  if (!/^[0-9a-f-]{36}$/.test(athleteId)) return null;
  const [{ data: athlete }, { data: membership }] = await Promise.all([
    supabase.from('athlete_profiles').select('id, full_name').eq('id', athleteId).maybeSingle(),
    supabase.from('memberships').select('id').eq('person_id', athleteId).eq('role', 'deportista').limit(1).maybeSingle(),
  ]);
  if (!athlete || !membership) return null;
  return { id: athlete.id, fullName: athlete.full_name };
}

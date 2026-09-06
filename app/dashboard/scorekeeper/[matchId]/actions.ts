'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveMembership } from '@/lib/auth/activeMembership';

// Puede gestionar el partido: el scorekeeper que lo tiene asignado (nunca
// otro scorekeeper -- eso se sigue exigiendo abajo), o el admin del club,
// sin importar quién sea el scorekeeper asignado (el admin no anota
// partidos, pero necesita poder corregir/reabrir cualquiera cuando le
// reportan un error después). Esto se repite en cada acción a propósito
// (Server Functions son alcanzables por POST directo, no solo desde la UI,
// así que cada una verifica el permiso por su cuenta en vez de confiar en
// que la pantalla no muestre el botón).
async function requireCanManageMatch(matchId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: match }, membership] = await Promise.all([
    supabase.from('matches').select('id, status, scorekeeper_id').eq('id', matchId).single(),
    getActiveMembership(supabase),
  ]);

  const isOwnScorekeeper = match?.scorekeeper_id === user.id;
  const isAdmin = membership?.role === 'admin';

  if (!match || !(isOwnScorekeeper || isAdmin)) {
    redirect('/dashboard?error=unauthorized');
  }

  return { supabase, match };
}

export async function startMatch(formData: FormData) {
  const matchId = formData.get('match_id') as string;
  const { supabase, match } = await requireCanManageMatch(matchId);

  if (match.status !== 'programado') {
    redirect(`/dashboard/scorekeeper/${matchId}`);
  }

  const { error } = await supabase.from('matches').update({ status: 'en_vivo' }).eq('id', matchId);

  if (error) {
    redirect(`/dashboard/scorekeeper/${matchId}?error=${encodeURIComponent(error.message)}`);
  }

  redirect(`/dashboard/scorekeeper/${matchId}`);
}

// Reabrir: el scorekeeper que cerró ESE partido (nunca otro scorekeeper), o
// el admin en cualquier partido finalizado del club -- ver
// requireCanManageMatch. Vuelve a "en_vivo" para que recupere edición
// normal -- la policy de match_player_stats ya exige ese estado para
// scorekeeper, y la de admin no tiene esa restricción, así que no hace
// falta tocar nada más para que la edición funcione de nuevo. La
// confirmación explícita vive en el cliente (ReopenMatchButton), esto es la
// validación de servidor. Reutilizado tal cual desde admin/matches y el
// box score -- mismo botón, misma acción, mismo destino (la pantalla de
// captura en vivo).
export async function reopenMatch(formData: FormData) {
  const matchId = formData.get('match_id') as string;
  const { supabase, match } = await requireCanManageMatch(matchId);

  if (match.status !== 'finalizado') {
    redirect(`/dashboard/scorekeeper/${matchId}`);
  }

  const { error } = await supabase.from('matches').update({ status: 'en_vivo' }).eq('id', matchId);

  if (error) {
    redirect(`/dashboard/scorekeeper/${matchId}?error=${encodeURIComponent(error.message)}`);
  }

  redirect(`/dashboard/scorekeeper/${matchId}`);
}

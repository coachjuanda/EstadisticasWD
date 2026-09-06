'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export type ClearMustChangePasswordState = { status: 'success' } | { status: 'error'; message: string };

// Se llama DESPUÉS de que el cliente ya actualizó la contraseña con éxito
// (auth.updateUser en el navegador) -- para ese punto la sesión (normal, o
// la de recuperación establecida desde el link del correo) ya quedó
// reflejada en las cookies que este server action lee, así que auth.getUser()
// siempre resuelve a la persona correcta. people no tiene policy de
// self-update (20260828000039), así que el UPDATE pasa por el service role;
// queda acotado porque el id sale de la sesión ya autenticada, nunca de un
// parámetro que el cliente pueda manipular.
export async function clearMustChangePasswordAction(): Promise<ClearMustChangePasswordState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: 'error', message: 'Sesión inválida.' };
  }

  const admin = createAdminClient();
  const { error } = await admin.from('people').update({ must_change_password: false }).eq('id', user.id);

  if (error) {
    return { status: 'error', message: error.message };
  }

  return { status: 'success' };
}

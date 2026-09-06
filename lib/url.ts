import { headers } from 'next/headers';

// Origen absoluto del request actual -- necesario para redirectTo de
// resetPasswordForEmail (Supabase exige URL absoluta, no relativa). No hay
// NEXT_PUBLIC_SITE_URL en este proyecto; se deriva de los headers del
// request en vez de hardcodear un dominio, así funciona igual en local y en
// producción sin variable de entorno nueva.
export async function getAppOrigin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { validateManualPassword, MIN_PASSWORD_LENGTH } from '@/lib/password-policy';
import { clearMustChangePasswordAction } from './actions';

type Status = 'checking' | 'ready' | 'invalid' | 'saving' | 'done';

function CambiarClaveCard({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-full flex-1 items-center justify-center bg-white px-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
        <div className="flex justify-center">
          <Image src="/logo-hockeyone.png" alt="Hockey.One" width={168} height={101} priority />
        </div>
        {children}
      </div>
    </main>
  );
}

// useSearchParams() exige un límite de Suspense alrededor -- si no, Next
// falla al pre-renderizar esta ruta en build (no en `next dev`, donde no se
// hace static generation, por eso solo se ve al desplegar). El fallback
// reutiliza el mismo layout de tarjeta con el mensaje "Verificando..." para
// que no haya salto visual antes de que el cliente resuelva la sesión real.
export default function CambiarClavePage() {
  return (
    <Suspense
      fallback={
        <CambiarClaveCard>
          <p className="mt-6 text-center text-sm text-neutral-500">Verificando...</p>
        </CambiarClaveCard>
      }
    >
      <CambiarClaveForm />
    </Suspense>
  );
}

// Página compartida por dos caminos que terminan igual (sesión autenticada +
// hay que fijar una contraseña nueva), pero que llegan distinto:
// - Forzado tras login normal: la cookie de sesión ya existe al cargar la
//   página (dashboard/layout.tsx y select-role/page.tsx redirigen acá antes
//   de dejar pasar a nadie con must_change_password=true).
// - Link de "cambia tu clave" por correo: Supabase entrega el token de
//   recuperación en el FRAGMENTO de la URL (#access_token=...), que nunca
//   llega al servidor -- solo el cliente de navegador puede leerlo y
//   convertirlo en sesión (createClient de @supabase/ssr lo hace solo al
//   montar, vía detectSessionInUrl). Por eso esta página tiene que ser
//   'use client' entera: un chequeo de sesión en el servidor vería "sin
//   sesión" en el primer render de ese segundo caso y redirigiría a /login
//   por error.
function CambiarClaveForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viaEmail = searchParams.get('via') === 'email';
  const supabase = useMemo(() => createClient(), []);

  const [status, setStatus] = useState<Status>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const resolvedRef = useRef(false);

  useEffect(() => {
    function markReady() {
      if (resolvedRef.current) return;
      resolvedRef.current = true;
      setStatus('ready');
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) markReady();
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) markReady();
    });

    // Si en unos segundos no apareció ninguna sesión (ni la de login normal,
    // ni una de recuperación desde el link), el link ya expiró o es
    // inválido -- no tiene sentido dejar el formulario esperando para
    // siempre.
    const timeout = setTimeout(() => {
      if (!resolvedRef.current) setStatus('invalid');
    }, 4000);

    return () => {
      subscription.subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, [supabase]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    const validationError = validateManualPassword(password);
    if (validationError) {
      setError(validationError);
      return;
    }

    setStatus('saving');

    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setStatus('ready');
      return;
    }

    // Best-effort: si esto falla, la contraseña ya quedó cambiada (lo que
    // importa para la seguridad de la cuenta) -- el flag desactualizado como
    // mucho hace que se lo vuelva a pedir la próxima vez, no bloquea nada.
    await clearMustChangePasswordAction();

    setStatus('done');
    router.push('/dashboard');
    router.refresh();
  }

  return (
    <CambiarClaveCard>
      {status === 'checking' && (
        <p className="mt-6 text-center text-sm text-neutral-500">Verificando...</p>
      )}

      {status === 'invalid' && (
        <>
          <p className="mt-6 text-center text-sm text-red-700">
            Este enlace no es válido o ya expiró.
          </p>
          <a
            href="/login"
            className="mt-4 block rounded-lg bg-brand-blue px-3 py-2 text-center text-sm font-semibold text-white hover:bg-brand-blue-hover"
          >
            Ir a iniciar sesión
          </a>
        </>
      )}

      {(status === 'ready' || status === 'saving' || status === 'done') && (
        <>
          <p className="mt-4 text-center text-sm text-neutral-500">
            {viaEmail
              ? 'Define tu nueva contraseña para continuar.'
              : 'Por seguridad, debes cambiar tu contraseña antes de continuar.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="password" className="text-sm font-medium text-neutral-700">
                Nueva contraseña
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-lg border border-neutral-300 px-3 py-2 text-neutral-900 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="confirm" className="text-sm font-medium text-neutral-700">
                Confirmar contraseña
              </label>
              <input
                id="confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="rounded-lg border border-neutral-300 px-3 py-2 text-neutral-900 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue"
              />
            </div>

            <p className="text-xs text-neutral-400">
              Mínimo {MIN_PASSWORD_LENGTH} caracteres, con al menos una letra y un número.
            </p>

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={status === 'saving' || status === 'done'}
              className="mt-2 rounded-lg bg-brand-blue px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand-blue-hover disabled:opacity-60"
            >
              {status === 'saving' || status === 'done' ? 'Guardando...' : 'Guardar contraseña'}
            </button>
          </form>
        </>
      )}
    </CambiarClaveCard>
  );
}

'use client';

import { useActionState, useState } from 'react';
import { sendPasswordResetEmailAction, type SendResetEmailState } from './actions';
import { isSyntheticEmail } from '@/lib/synthetic-email';

const initialState: SendResetEmailState = { status: 'idle' };

export function SendResetEmailButton({ userId, email }: { userId: string; email: string }) {
  const [state, formAction, pending] = useActionState(sendPasswordResetEmailAction, initialState);
  const [dismissed, setDismissed] = useState(false);

  // Chequeo also en el cliente (la acción lo repite en el servidor, que es
  // el que de verdad importa) -- así el admin ve de una vez, sin tener que
  // hacer clic primero, que a esta persona no le va a llegar nada.
  if (isSyntheticEmail(email)) {
    return (
      <span className="text-xs text-neutral-400" title="Correo interno de la carga masiva, no es una casilla real">
        Sin correo real
      </span>
    );
  }

  if (state.status === 'success' && !dismissed) {
    return (
      <div className="mt-1 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
        Correo enviado a {state.email}.
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="ml-2 text-amber-700 hover:underline"
        >
          Listo
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="inline-flex flex-col">
      <input type="hidden" name="user_id" value={userId} />
      {state.status === 'error' && <p className="text-xs text-red-600">{state.message}</p>}
      <button type="submit" disabled={pending} className="text-xs text-neutral-500 hover:underline disabled:opacity-50">
        {pending ? 'Enviando...' : 'Enviar cambio de contraseña por correo'}
      </button>
    </form>
  );
}

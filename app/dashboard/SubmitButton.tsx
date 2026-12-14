'use client';

import { useFormStatus } from 'react-dom';

// Botón de envío que se bloquea mientras la server action del formulario está
// en curso, para que un doble clic no la dispare dos veces.
export function SubmitButton({ label, className }: { label: string; className: string }) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} className={`${className} disabled:opacity-50`}>
      {pending ? 'Guardando...' : label}
    </button>
  );
}

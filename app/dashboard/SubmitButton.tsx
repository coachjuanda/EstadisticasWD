'use client';

import type { ComponentProps } from 'react';
import { useFormStatus } from 'react-dom';

// Reemplazo directo de <button type="submit"> en formularios con server
// action: se bloquea mientras la acción está en curso, para que un doble clic
// no la dispare dos veces. Sin pendingLabel (flechas, íconos) conserva su texto.
export function SubmitButton({
  pendingLabel,
  disabled,
  className = '',
  children,
  ...props
}: Omit<ComponentProps<'button'>, 'type'> & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  const dimmed = className.includes('disabled:opacity') ? '' : ' disabled:opacity-50';

  return (
    <button {...props} type="submit" disabled={pending || disabled} className={`${className}${dimmed}`}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

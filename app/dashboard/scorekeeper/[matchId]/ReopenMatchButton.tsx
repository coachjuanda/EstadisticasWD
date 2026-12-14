'use client';

import { reopenMatch } from './actions';
import { SubmitButton } from '../../SubmitButton';

const DEFAULT_BUTTON_CLASS =
  'mt-3 inline-block w-full rounded-lg border border-brand-blue px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-brand-blue/5';

// Mismo componente para las 3 pantallas donde puede aparecer "Reabrir
// partido" (esta pantalla de captura, la lista de admin/matches, el box
// score) -- mismo botón, misma acción de servidor, misma confirmación
// explícita. `buttonClassName` solo ajusta el estilo al contexto donde
// vive (bloque grande acá vs. link inline en una fila de tabla/lista).
export function ReopenMatchButton({
  matchId,
  buttonClassName = DEFAULT_BUTTON_CLASS,
}: {
  matchId: string;
  buttonClassName?: string;
}) {
  return (
    <form
      action={reopenMatch}
      onSubmit={(e) => {
        if (
          !confirm(
            '¿Reabrir este partido para editar? Volverá a estado "en_vivo" y podrás corregir estadísticas.'
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="match_id" value={matchId} />
      <SubmitButton pendingLabel="Reabriendo..." className={buttonClassName}>
        Reabrir partido
      </SubmitButton>
    </form>
  );
}

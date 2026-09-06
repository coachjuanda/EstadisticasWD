'use client';

import { reopenMatch } from './actions';

export function ReopenMatchButton({ matchId }: { matchId: string }) {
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
      <button
        type="submit"
        className="mt-3 inline-block w-full rounded-lg border border-brand-blue px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-brand-blue/5"
      >
        Reabrir partido
      </button>
    </form>
  );
}

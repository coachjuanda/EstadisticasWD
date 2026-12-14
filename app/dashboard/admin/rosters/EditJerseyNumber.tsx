'use client';

import { useState } from 'react';
import { updateRosterPlayerJersey } from './actions';
import { SubmitButton } from '../../SubmitButton';

export function EditJerseyNumber({
  id,
  rosterId,
  jerseyNumber,
}: {
  id: string;
  rosterId: string;
  jerseyNumber: number | null;
}) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="rounded px-1.5 py-0.5 hover:bg-neutral-100"
        title="Editar número de camiseta"
      >
        {jerseyNumber ?? '—'}
      </button>
    );
  }

  return (
    <form action={updateRosterPlayerJersey} className="flex items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="roster_id" value={rosterId} />
      <input
        type="number"
        name="jersey_number"
        min={0}
        defaultValue={jerseyNumber ?? ''}
        autoFocus
        className="w-16 rounded border border-neutral-300 px-1.5 py-0.5 text-sm"
      />
      <SubmitButton pendingLabel="Guardando..." className="text-xs font-semibold text-brand-blue hover:underline">
        Guardar
      </SubmitButton>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="text-xs text-neutral-500 hover:underline"
      >
        Cancelar
      </button>
    </form>
  );
}

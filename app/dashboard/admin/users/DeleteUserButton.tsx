'use client';

import { deleteUserAction } from './actions';
import { SubmitButton } from '../../SubmitButton';

export function DeleteUserButton({ userId, userName }: { userId: string; userName: string }) {
  return (
    <form
      action={deleteUserAction}
      onSubmit={(e) => {
        if (!confirm(`¿Eliminar a ${userName}? Esta acción no se puede deshacer.`)) {
          e.preventDefault();
        }
      }}
      className="inline"
    >
      <input type="hidden" name="id" value={userId} />
      <SubmitButton pendingLabel="Eliminando..." className="text-xs text-red-600 hover:underline">
        Eliminar
      </SubmitButton>
    </form>
  );
}

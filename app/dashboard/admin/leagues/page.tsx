import { createClient } from '@/lib/supabase/server';
import { createLeague, updateLeague, deleteLeague } from './actions';
import { SubmitButton } from '../../SubmitButton';

export default async function LeaguesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; edit?: string }>;
}) {
  const { error, edit } = await searchParams;
  const supabase = await createClient();

  const { data: leagues } = await supabase.from('leagues').select('id, name').order('name');

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-xl font-semibold text-neutral-900">Ligas</h1>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-left text-neutral-500">
            <th className="py-2 font-medium">Nombre</th>
            <th className="py-2"></th>
          </tr>
        </thead>
        <tbody>
          {(leagues ?? []).map((league) =>
            edit === league.id ? (
              <tr key={league.id} className="border-b border-neutral-100">
                <td colSpan={2} className="py-3">
                  <form action={updateLeague} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={league.id} />
                    <input
                      name="name"
                      defaultValue={league.name}
                      required
                      className="rounded-lg border border-neutral-300 px-2 py-1"
                    />
                    <SubmitButton
                      pendingLabel="Guardando..."
                      className="rounded-lg bg-brand-blue px-3 py-1 text-white hover:bg-brand-blue-hover"
                    >
                      Guardar
                    </SubmitButton>
                    <a href="/dashboard/admin/leagues" className="text-neutral-500 hover:underline">
                      Cancelar
                    </a>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={league.id} className="border-b border-neutral-100">
                <td className="py-2">{league.name}</td>
                <td className="py-2 text-right">
                  <a
                    href={`/dashboard/admin/leagues?edit=${league.id}`}
                    className="mr-3 text-brand-blue hover:underline"
                  >
                    Editar
                  </a>
                  <form action={deleteLeague} className="inline">
                    <input type="hidden" name="id" value={league.id} />
                    <SubmitButton pendingLabel="Eliminando..." className="text-red-600 hover:underline">
                      Eliminar
                    </SubmitButton>
                  </form>
                </td>
              </tr>
            )
          )}
          {(leagues ?? []).length === 0 && (
            <tr>
              <td colSpan={2} className="py-4 text-neutral-500">
                No hay ligas todavía.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <h2 className="mt-8 text-sm font-semibold text-neutral-700">Crear nueva liga</h2>
      <form action={createLeague} className="mt-3 flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500" htmlFor="name">
            Nombre
          </label>
          <input
            id="name"
            name="name"
            required
            placeholder="Ej. Fedepatín"
            className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
          />
        </div>
        <SubmitButton
          pendingLabel="Creando..."
          className="rounded-lg bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-blue-hover"
        >
          Crear
        </SubmitButton>
      </form>
    </div>
  );
}

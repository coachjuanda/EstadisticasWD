// PostgREST (Supabase) devuelve como máximo 1000 filas por consulta y corta
// el resto EN SILENCIO -- sin error, los totales y porcentajes simplemente
// salen mal. fetchAllRows pide bloques consecutivos con .range() hasta que un
// bloque llega incompleto. La consulta debe venir con un .order() estable
// (por clave única) para que los bloques no se solapen ni se salten filas.
export const PAGE_SIZE = 1000;

export async function fetchAllRows<T>(
  buildQuery: () => {
    range: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
  }
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    // Mismo cast que hacía .returns<T[]>(): el cliente no tiene tipos
    // generados de la BD, así que infiere los joins como arreglos.
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

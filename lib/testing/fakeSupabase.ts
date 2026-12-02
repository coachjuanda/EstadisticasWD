// Simulador mínimo del cliente de Supabase para pruebas (Vitest), sin red ni
// base de datos. Cada tabla es una lista de filas YA con la forma que
// devolvería PostgREST (embeds anidados incluidos): el select() se ignora,
// pero los filtros SÍ se aplican -- si un reporte olvida un .eq() o un .in(),
// le llegan filas que no debería y el test lo detecta.
//
// También imita el tope de PostgREST: sin .range(), una consulta devuelve
// como máximo MAX_ROWS filas y corta el resto en silencio. Así un test puede
// probar que un reporte pagina bien (y que fallaría si dejara de paginar).
//
// Filtros soportados: eq, neq, in, gte, lte, or("col.is.null,col.eq.x"),
// con rutas con punto para columnas de tablas embebidas
// ('rosters.team_id', 'training_sessions.scheduled_at').

export const MAX_ROWS = 1000;

type Row = Record<string, unknown>;
type Predicate = (row: Row) => boolean;

export type FakeDb = Record<string, Row[]>;

export type QueryLog = { table: string; range: [number, number] | null; filters: string[] };

function getPath(row: Row, path: string): unknown {
  let current: unknown = row;
  for (const part of path.split('.')) {
    if (current === null || current === undefined) return undefined;
    current = (current as Row)[part];
  }
  return current;
}

class FakeQuery implements PromiseLike<{ data: unknown; error: { message: string } | null }> {
  private predicates: Predicate[] = [];
  private filterLog: string[] = [];
  private orderBy: { column: string; ascending: boolean }[] = [];
  private rangeWindow: [number, number] | null = null;
  private single = false;

  constructor(
    private readonly table: string,
    private readonly db: FakeDb,
    private readonly log: QueryLog[],
    private readonly failTables: Set<string>
  ) {}

  select() {
    return this;
  }
  returns() {
    return this;
  }

  private where(label: string, predicate: Predicate) {
    this.filterLog.push(label);
    this.predicates.push(predicate);
    return this;
  }

  eq(column: string, value: unknown) {
    return this.where(`eq ${column}=${String(value)}`, (r) => getPath(r, column) === value);
  }
  neq(column: string, value: unknown) {
    return this.where(`neq ${column}=${String(value)}`, (r) => getPath(r, column) !== value);
  }
  in(column: string, values: unknown[]) {
    return this.where(`in ${column}`, (r) => values.includes(getPath(r, column)));
  }
  gte(column: string, value: string) {
    return this.where(`gte ${column}`, (r) => String(getPath(r, column) ?? '') >= value);
  }
  lte(column: string, value: string) {
    return this.where(`lte ${column}`, (r) => String(getPath(r, column) ?? '') <= value);
  }
  or(expression: string) {
    const alternatives: Predicate[] = expression.split(',').map((clause) => {
      const [column, op, ...rest] = clause.split('.');
      const value = rest.join('.');
      if (op === 'is' && value === 'null') return (r: Row) => getPath(r, column) === null || getPath(r, column) === undefined;
      if (op === 'eq') return (r: Row) => getPath(r, column) === value;
      throw new Error(`fakeSupabase: operador or() no soportado: ${clause}`);
    });
    return this.where(`or ${expression}`, (r) => alternatives.some((p) => p(r)));
  }

  order(column: string, options?: { ascending?: boolean; referencedTable?: string }) {
    // Orden dentro de una tabla embebida: no cambia las filas de esta tabla.
    if (!options?.referencedTable) this.orderBy.push({ column, ascending: options?.ascending ?? true });
    return this;
  }

  range(from: number, to: number) {
    this.rangeWindow = [from, to];
    return this;
  }

  maybeSingle() {
    this.single = true;
    return this;
  }

  private execute(): { data: unknown; error: { message: string } | null } {
    this.log.push({ table: this.table, range: this.rangeWindow, filters: this.filterLog });
    if (this.failTables.has(this.table)) return { data: null, error: { message: `fallo simulado en ${this.table}` } };

    let rows = (this.db[this.table] ?? []).filter((r) => this.predicates.every((p) => p(r)));
    for (const { column, ascending } of [...this.orderBy].reverse()) {
      rows = [...rows].sort((a, b) => {
        const cmp = String(getPath(a, column) ?? '').localeCompare(String(getPath(b, column) ?? ''));
        return ascending ? cmp : -cmp;
      });
    }
    if (this.single) return { data: rows[0] ?? null, error: null };

    // Tope de PostgREST: una página nunca trae más de MAX_ROWS filas.
    const [from, to] = this.rangeWindow ?? [0, MAX_ROWS - 1];
    const end = Math.min(to + 1, from + MAX_ROWS);
    return { data: rows.slice(from, end), error: null };
  }

  then<TResult1 = { data: unknown; error: { message: string } | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: unknown; error: { message: string } | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

export function createFakeSupabase(db: FakeDb, options: { userId?: string | null; failTables?: string[] } = {}) {
  const log: QueryLog[] = [];
  const failTables = new Set(options.failTables ?? []);
  const userId = options.userId === undefined ? 'user-1' : options.userId;
  const client = {
    auth: {
      getUser: async () => ({ data: { user: userId ? { id: userId } : null }, error: null }),
    },
    from: (table: string) => new FakeQuery(table, db, log, failTables),
  };
  // Los loaders reciben SupabaseClient<any>; el simulador cubre solo lo que usan.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { client: client as any, log };
}

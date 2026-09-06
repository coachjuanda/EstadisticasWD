import Link from 'next/link';

// Filtro de Estado + rango de fechas, mismo patrón visual en las 3 pantallas
// que listan partidos (scorekeeper, admin, coach). "active" (Programado + en
// vivo) es el valor por default -- oculta lo finalizado hasta que se pida
// explícitamente. `children` deja espacio para filtros propios del rol (ej.
// "Equipo" en admin) dentro de la misma fila/form.
export function MatchStatusDateFilters({
  basePath,
  statusValue,
  dateFrom,
  dateTo,
  tournamentIdToPreserve,
  isFiltered,
  children,
}: {
  basePath: string;
  statusValue: string;
  dateFrom?: string;
  dateTo?: string;
  // El torneo seleccionado (pestañas) vive en la URL, no en este form -- sin
  // este hidden, enviar el form de Estado/Fecha borraría la pestaña activa.
  // undefined cuando el usuario nunca tocó una pestaña (deja que la próxima
  // carga vuelva a resolver el torneo más relevante por default).
  tournamentIdToPreserve?: string;
  isFiltered: boolean;
  children?: React.ReactNode;
}) {
  return (
    <form method="GET" className="mt-4 flex flex-wrap items-end gap-2">
      {tournamentIdToPreserve !== undefined && (
        <input type="hidden" name="tournament_id" value={tournamentIdToPreserve} />
      )}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-neutral-500" htmlFor="filter-status">
          Estado
        </label>
        <select
          id="filter-status"
          name="status"
          defaultValue={statusValue}
          className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
        >
          <option value="active">Programado + en vivo</option>
          <option value="programado">Programado</option>
          <option value="en_vivo">En vivo</option>
          <option value="finalizado">Finalizado</option>
          <option value="">Todos</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-neutral-500" htmlFor="filter-date-from">
          Desde
        </label>
        <input
          id="filter-date-from"
          type="date"
          name="date_from"
          defaultValue={dateFrom ?? ''}
          className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-neutral-500" htmlFor="filter-date-to">
          Hasta
        </label>
        <input
          id="filter-date-to"
          type="date"
          name="date_to"
          defaultValue={dateTo ?? ''}
          className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
        />
      </div>
      {children}
      <button
        type="submit"
        className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
      >
        Filtrar
      </button>
      {isFiltered && (
        <Link href={basePath} className="text-sm text-neutral-500 hover:underline">
          Limpiar
        </Link>
      )}
    </form>
  );
}

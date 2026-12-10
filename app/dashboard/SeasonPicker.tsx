import Link from 'next/link';
import { ALL_SEASONS, seasonLabel } from '@/lib/seasons';

// Selector de temporada (semestre) compartido. Componente de servidor: cada
// opción es un link, así funciona sin JavaScript y queda en la URL.
// selected = null significa "Todas" (solo si allowAll).
export function SeasonPicker({
  options,
  selected,
  hrefFor,
  allowAll = false,
}: {
  options: string[];
  selected: string | null;
  hrefFor: (season: string) => string;
  allowAll?: boolean;
}) {
  const pill = (active: boolean) =>
    active
      ? 'rounded-full bg-brand-blue px-3 py-1 font-semibold text-white'
      : 'rounded-full border border-neutral-300 bg-white px-3 py-1 text-neutral-600 hover:bg-neutral-100';

  // La temporada elegida siempre aparece marcada, aunque no tenga datos.
  const shown = selected && !options.includes(selected) ? [...options, selected].sort((a, b) => b.localeCompare(a)) : options;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <span className="text-xs text-neutral-500">Temporada</span>
      {shown.map((s) => (
        <Link key={s} href={hrefFor(s)} className={pill(selected === s)}>
          {seasonLabel(s)}
        </Link>
      ))}
      {allowAll && (
        <Link href={hrefFor(ALL_SEASONS)} className={pill(selected === null)}>
          Todas
        </Link>
      )}
    </div>
  );
}

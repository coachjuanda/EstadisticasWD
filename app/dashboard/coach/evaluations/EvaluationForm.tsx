import { SubmitButton } from '../../SubmitButton';
import { SCALE_MEANINGS, SCALE_VALUES } from '@/lib/evaluations/scale';
import { DOFA_ITEMS, dofaTitle } from '@/lib/evaluations/dofa';

type Item = { id: string; key: string; label: string; sort_order: number };
type Block = { id: string; key: string; label: string; sort_order: number; items: Item[] };

export function EvaluationForm({
  action,
  athleteName,
  blocks,
  isGoalie,
  hiddenFields,
  existingScores,
  existingBlockNotes,
  existingDofa,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  athleteName: string;
  blocks: Block[];
  isGoalie: boolean;
  hiddenFields: Record<string, string>;
  existingScores?: Record<string, number>;
  existingBlockNotes?: Record<string, string>;
  existingDofa?: Record<string, string>;
  submitLabel: string;
}) {
  return (
    <form action={action} className="flex flex-col gap-6">
      {Object.entries(hiddenFields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

      <h1 className="text-xl font-semibold text-neutral-900">
        Evaluación técnica — {athleteName}
      </h1>

      {blocks.map((block) => (
        <section
          key={block.id}
          className="rounded-xl border border-neutral-200 bg-white p-4"
        >
          <h2 className="text-sm font-semibold text-neutral-700">{block.label}</h2>
          <div className="mt-3 flex flex-col gap-3">
            {block.items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`score_${item.id}`}
                  className="text-sm text-neutral-700"
                >
                  {item.label}
                </label>
                <select
                  id={`score_${item.id}`}
                  name={`score_${item.id}`}
                  required
                  defaultValue={existingScores?.[item.id] ?? ''}
                  className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
                >
                  <option value="" disabled>
                    Elige...
                  </option>
                  {SCALE_VALUES.map((n) => (
                    <option key={n} value={n}>
                      {`${n} · ${SCALE_MEANINGS[n]}`}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-col gap-1">
            <label
              htmlFor={`block_notes_${block.id}`}
              className="text-xs text-neutral-500"
            >
              Observaciones del bloque
            </label>
            <textarea
              id={`block_notes_${block.id}`}
              name={`block_notes_${block.id}`}
              rows={2}
              defaultValue={existingBlockNotes?.[block.id] ?? ''}
              className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
            />
          </div>
        </section>
      ))}

      {/* DOFA: 4 campos de texto, iguales para porteros y jugadores de campo. */}
      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-700">{dofaTitle(isGoalie)}</h2>
        <div className="mt-3 flex flex-col gap-3">
          {DOFA_ITEMS.map((item) => {
            const name = `dofa_${item.key}`;
            return (
              <div key={item.key} className="flex flex-col gap-1">
                <label htmlFor={name} className="text-sm font-medium text-neutral-800">
                  {item.label}
                </label>
                <textarea
                  id={name}
                  name={name}
                  rows={3}
                  defaultValue={existingDofa?.[item.key] ?? ''}
                  className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
                />
              </div>
            );
          })}
        </div>
      </section>

      <SubmitButton
        pendingLabel="Guardando..."
        className="w-fit rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-hover"
      >
        {submitLabel}
      </SubmitButton>
    </form>
  );
}

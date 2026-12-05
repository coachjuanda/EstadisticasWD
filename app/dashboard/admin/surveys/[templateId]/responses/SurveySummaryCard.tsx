import type { QuestionSummary } from '@/lib/reports/surveyResults';

// Barra horizontal simple (sin librería de gráficas): ancho = porcentaje.
function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-2 w-full rounded-full bg-neutral-100" aria-hidden>
      <div className="h-2 rounded-full bg-brand-blue" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SurveySummaryCard({ index, item }: { index: number; item: QuestionSummary }) {
  const { question, summary } = item;
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4">
      <h3 className="text-sm font-medium text-neutral-900">
        {index + 1}. {question.questionText}
        {!question.isActive && <span className="ml-2 text-xs text-neutral-400">(pregunta inactiva)</span>}
      </h3>
      <p className="mt-0.5 text-xs text-neutral-500">
        {summary.answered} {summary.answered === 1 ? 'respuesta' : 'respuestas'}
      </p>

      {summary.kind === 'escala' && (
        <div className="mt-3">
          <p className="text-2xl font-semibold tabular-nums text-neutral-900">
            {summary.average !== null ? summary.average.toFixed(1) : '—'}
            <span className="ml-1 text-sm font-normal text-neutral-500">
              promedio ({question.scaleMin} a {question.scaleMax})
            </span>
          </p>
          <div className="mt-2 flex flex-col gap-1">
            {summary.distribution.map((d) => (
              <div key={d.value} className="grid grid-cols-[2rem_1fr_5rem] items-center gap-2 text-xs">
                <span className="text-right font-medium tabular-nums text-neutral-700">{d.value}</span>
                <Bar pct={d.pct} />
                <span className="tabular-nums text-neutral-500">
                  {d.count} · {d.pct}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {summary.kind === 'opcion_multiple' && (
        <div className="mt-3 flex flex-col gap-2">
          {summary.options.map((o) => (
            <div key={o.option} className="text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-700">{o.option}</span>
                <span className="shrink-0 tabular-nums text-neutral-500">
                  {o.count} · {o.pct}%
                </span>
              </div>
              <div className="mt-1">
                <Bar pct={o.pct} />
              </div>
            </div>
          ))}
        </div>
      )}

      {summary.kind === 'texto_libre' &&
        (summary.texts.length > 0 ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-medium text-brand-blue">
              Ver las {summary.texts.length} respuestas
            </summary>
            <ul className="mt-2 flex flex-col gap-2">
              {summary.texts.map((t, i) => (
                <li key={i} className="rounded-lg bg-neutral-50 p-2 text-sm text-neutral-800">
                  {t.text}
                  <span className="mt-0.5 block text-xs text-neutral-500">— {t.fullName}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <p className="mt-2 text-sm text-neutral-500">Sin respuestas.</p>
        ))}
    </section>
  );
}

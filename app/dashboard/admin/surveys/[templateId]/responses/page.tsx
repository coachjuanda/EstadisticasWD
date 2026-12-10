import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loadSurveyResults } from '@/lib/reports/surveyResults';
import { SurveySummaryCard } from './SurveySummaryCard';
import { SeasonPicker } from '../../../../SeasonPicker';
import { ALL_SEASONS, SEASON_PARAM, resolveSeason, seasonOptions } from '@/lib/seasons';

export default async function SurveyResponsesPage({
  params,
  searchParams,
}: {
  params: Promise<{ templateId: string }>;
  searchParams: Promise<{ temporada?: string }>;
}) {
  const { templateId } = await params;
  const { temporada } = await searchParams;
  // Por defecto la temporada actual; "todas" junta todas las temporadas.
  const season = resolveSeason(temporada, { allowAll: true });
  const supabase = await createClient();

  const result = await loadSurveyResults(supabase, templateId, season);
  if (!result.ok) {
    redirect('/dashboard/admin/surveys');
  }
  const { template, questions, respondents, summaries, seasonsWithData } = result.data;
  const seasonQuery = `${SEASON_PARAM}=${season ?? ALL_SEASONS}`;

  return (
    <div className="mx-auto max-w-3xl">
      <a href={`/dashboard/admin/surveys/${templateId}`} className="text-sm text-neutral-500 hover:underline">
        ← Volver a la encuesta
      </a>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">Respuestas — {template.title}</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {respondents.length} {respondents.length === 1 ? 'persona respondió' : 'personas respondieron'}
            {season ? ' en esta temporada' : ' en total'}
          </p>
          <SeasonPicker
            options={seasonOptions(seasonsWithData)}
            selected={season}
            allowAll
            hrefFor={(s) => `/dashboard/admin/surveys/${templateId}/responses?${SEASON_PARAM}=${s}`}
          />
        </div>
        {respondents.length > 0 && (
          <a
            href={`/api/reports/surveys/${templateId}/excel?${seasonQuery}`}
            className="rounded-lg bg-brand-blue px-3 py-2 text-sm font-medium text-white hover:bg-brand-blue-hover"
          >
            Descargar Excel
          </a>
        )}
      </div>

      {respondents.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-500">{season ? 'Nadie ha respondido en esta temporada.' : 'Nadie ha respondido todavía.'}</p>
      ) : (
        <>
          <h2 className="mt-6 text-sm font-semibold text-neutral-700">Resumen por pregunta</h2>
          <div className="mt-3 flex flex-col gap-3">
            {summaries.map((item, i) => (
              <SurveySummaryCard key={item.question.id} index={i} item={item} />
            ))}
          </div>

          <h2 className="mt-8 text-sm font-semibold text-neutral-700">Respuestas por persona</h2>
          <div className="mt-3 flex flex-col gap-2">
            {respondents.map((r) => (
              <details key={r.responseId} className="rounded-xl border border-neutral-200 bg-white p-4">
                <summary className="cursor-pointer">
                  <span className="text-sm font-medium text-neutral-900">{r.fullName}</span>
                  <span className="ml-2 text-xs text-neutral-500">
                    {new Date(r.submittedAt).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </summary>
                <dl className="mt-3 flex flex-col gap-2">
                  {questions.map((q, i) => (
                    <div key={q.id} className="text-sm">
                      <dt className="text-neutral-500">
                        {i + 1}. {q.questionText}
                      </dt>
                      <dd className="text-neutral-900">{String(r.answers[q.id] ?? '—')}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

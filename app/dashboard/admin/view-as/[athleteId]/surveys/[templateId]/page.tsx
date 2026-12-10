import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { viewAsBase } from '@/lib/auth/viewAs';
import { SurveyAnswersView } from '../../../../../athlete/AthleteViews';
import { SEASON_PARAM, resolveSeason, seasonLabel } from '@/lib/seasons';

// Solo lectura: si el deportista ya respondió se ven sus respuestas; si no,
// solo se avisa que está pendiente (el admin nunca responde por él).
export default async function ViewAsSurveyPage({
  params,
  searchParams,
}: {
  params: Promise<{ athleteId: string; templateId: string }>;
  searchParams: Promise<{ temporada?: string }>;
}) {
  const { athleteId, templateId } = await params;
  const { temporada } = await searchParams;
  const season = resolveSeason(temporada)!;
  const supabase = await createClient();
  const backHref = `${viewAsBase(athleteId)}/surveys?${SEASON_PARAM}=${season}`;

  const { data: template } = await supabase
    .from('survey_templates')
    .select('id, title, description')
    .eq('id', templateId)
    .maybeSingle();
  if (!template) redirect(backHref);

  const { data: response } = await supabase
    .from('survey_responses')
    .select('id')
    .eq('template_id', templateId)
    .eq('user_id', athleteId)
    .eq('season', season)
    .maybeSingle();

  if (!response) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Link href={backHref} className="mb-4 inline-block text-sm text-neutral-500 hover:underline">
          ← Volver
        </Link>
        <h1 className="text-xl font-semibold text-neutral-900">{template.title}</h1>
        <p className="mt-2 text-sm text-neutral-500">Esta persona no ha respondido esta encuesta en la temporada {seasonLabel(season)}.</p>
        <Link href={backHref} className="mt-8 inline-block text-sm text-neutral-500 hover:underline">
          ← Volver
        </Link>
      </div>
    );
  }

  const [{ data: questions }, { data: answers }] = await Promise.all([
    supabase
      .from('survey_questions')
      .select('id, question_text')
      .eq('template_id', templateId)
      .order('sort_order')
      .returns<{ id: string; question_text: string }[]>(),
    supabase.from('survey_answers').select('question_id, answer_value').eq('response_id', response.id),
  ]);

  return (
    <SurveyAnswersView
      title={template.title}
      description={template.description}
      note={`Ya respondió esta encuesta en la temporada ${seasonLabel(season)}.`}
      questions={questions ?? []}
      answerByQuestion={new Map((answers ?? []).map((a) => [a.question_id, a.answer_value]))}
      backHref={backHref}
    />
  );
}

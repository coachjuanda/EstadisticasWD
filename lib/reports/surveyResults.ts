import type { SupabaseClient } from '@supabase/supabase-js';
import { getActiveMembership } from '@/lib/auth/activeMembership';
import type { LoadResult } from './matchBoxScore';
import { fetchAllRows } from './fetchAllRows';

// Resultados de una encuesta: respuestas por persona + resumen por pregunta.
// Lo usan la pantalla Admin -> Encuestas -> Respuestas y su descarga en Excel,
// así el archivo siempre muestra exactamente lo mismo que la pantalla.
//
// survey_answers crece (preguntas x respuestas): con 22 preguntas, 46
// encuestas ya pasan las 1000 filas que devuelve PostgREST por consulta, así
// que respuestas y answers se piden paginadas.

export type SurveyQuestionType = 'escala' | 'opcion_multiple' | 'texto_libre';

export type SurveyQuestion = {
  id: string;
  questionText: string;
  questionType: SurveyQuestionType;
  options: string[] | null;
  scaleMin: number;
  scaleMax: number;
  sortOrder: number;
  isActive: boolean;
};

export type SurveyRespondent = {
  responseId: string;
  userId: string;
  fullName: string;
  submittedAt: string;
  answers: Record<string, string | number>; // question_id -> valor
};

export type ScaleSummary = {
  kind: 'escala';
  answered: number;
  average: number | null;
  distribution: { value: number; count: number; pct: number }[];
};
export type ChoiceSummary = {
  kind: 'opcion_multiple';
  answered: number;
  options: { option: string; count: number; pct: number }[];
};
export type TextSummary = {
  kind: 'texto_libre';
  answered: number;
  texts: { fullName: string; text: string }[];
};
export type QuestionSummary = { question: SurveyQuestion; summary: ScaleSummary | ChoiceSummary | TextSummary };

export type SurveyResultsData = {
  template: { id: string; title: string; target: string };
  questions: SurveyQuestion[];
  respondents: SurveyRespondent[];
  summaries: QuestionSummary[];
  // Semestres con al menos una respuesta, y el que se está mostrando
  // (null = todos).
  seasonsWithData: string[];
  selectedSeason: string | null;
};

const pct = (count: number, total: number) => (total > 0 ? Math.round((count / total) * 100) : 0);

// Resumen puro (sin base de datos) para poder probarlo aislado.
export function summarizeSurvey(questions: SurveyQuestion[], respondents: SurveyRespondent[]): QuestionSummary[] {
  return questions.map((question) => {
    const values = respondents
      .map((r) => ({ fullName: r.fullName, value: r.answers[question.id] }))
      .filter((v): v is { fullName: string; value: string | number } => v.value !== undefined && v.value !== '');
    const answered = values.length;

    if (question.questionType === 'escala') {
      const numbers = values.map((v) => Number(v.value)).filter((n) => Number.isFinite(n));
      const distribution = [];
      for (let value = question.scaleMin; value <= question.scaleMax; value++) {
        const count = numbers.filter((n) => n === value).length;
        distribution.push({ value, count, pct: pct(count, numbers.length) });
      }
      const average = numbers.length > 0 ? Math.round((numbers.reduce((a, b) => a + b, 0) / numbers.length) * 100) / 100 : null;
      return { question, summary: { kind: 'escala', answered: numbers.length, average, distribution } };
    }

    if (question.questionType === 'opcion_multiple') {
      // Las opciones configuradas van primero y en su orden (aunque nadie las
      // elija); una respuesta que ya no está entre las opciones (se editó la
      // pregunta después) se agrega al final en vez de perderse.
      const order = [...(question.options ?? [])];
      for (const v of values) if (!order.includes(String(v.value))) order.push(String(v.value));
      const options = order.map((option) => {
        const count = values.filter((v) => String(v.value) === option).length;
        return { option, count, pct: pct(count, answered) };
      });
      return { question, summary: { kind: 'opcion_multiple', answered, options } };
    }

    const texts = values
      .map((v) => ({ fullName: v.fullName, text: String(v.value).trim() }))
      .filter((t) => t.text.length > 0);
    return { question, summary: { kind: 'texto_libre', answered: texts.length, texts } };
  });
}

type QuestionRow = {
  id: string;
  question_text: string;
  question_type: SurveyQuestionType;
  options: string[] | null;
  scale_min: number;
  scale_max: number;
  sort_order: number;
  is_active: boolean;
};
type ResponseRow = { id: string; user_id: string; submitted_at: string; season?: string | null };
type AnswerRow = { id: string; response_id: string; question_id: string; answer_value: string | number };
type NameRow = { id: string; full_name: string };

// .in() con cientos de IDs vuelve la URL demasiado larga: se parte en bloques.
const NAME_CHUNK = 150;

export async function loadSurveyResults(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  templateId: string,
  // Semestre "YYYY-1|2"; sin valor = todas las temporadas.
  season?: string | null
): Promise<LoadResult<SurveyResultsData>> {
  const membership = await getActiveMembership(supabase);
  if (!membership || membership.role !== 'admin') return { ok: false, reason: 'unauthorized' };

  const { data: template } = await supabase
    .from('survey_templates')
    .select('id, title, target')
    .eq('id', templateId)
    .maybeSingle<{ id: string; title: string; target: string }>();
  if (!template) return { ok: false, reason: 'not_found' };

  const [questionRows, allResponseRows, allAnswerRows] = await Promise.all([
    fetchAllRows<QuestionRow>(() =>
      supabase
        .from('survey_questions')
        .select('id, question_text, question_type, options, scale_min, scale_max, sort_order, is_active')
        .eq('template_id', templateId)
        .order('sort_order')
        .order('id')
    ),
    fetchAllRows<ResponseRow>(() =>
      supabase.from('survey_responses').select('id, user_id, submitted_at, season').eq('template_id', templateId).order('id')
    ),
    // Filtrar por encuesta vía el join (en vez de .in(responseIds)): sin
    // listas largas en la URL, y paginado por la clave única.
    fetchAllRows<AnswerRow>(() =>
      supabase
        .from('survey_answers')
        .select('id, response_id, question_id, answer_value, survey_responses!inner(template_id)')
        .eq('survey_responses.template_id', templateId)
        .order('id')
    ),
  ]);

  // La temporada se filtra acá (en JS): son pocas respuestas por encuesta y
  // así las respuestas sueltas se filtran por la misma lista.
  const seasonsWithData = [...new Set(allResponseRows.map((r) => r.season).filter((x): x is string => !!x))];
  const responseRows = season ? allResponseRows.filter((r) => r.season === season) : allResponseRows;
  const responseIds = new Set(responseRows.map((r) => r.id));
  const answerRows = season ? allAnswerRows.filter((a) => responseIds.has(a.response_id)) : allAnswerRows;

  const userIds = [...new Set(responseRows.map((r) => r.user_id))];
  const nameById = new Map<string, string>();
  for (let i = 0; i < userIds.length; i += NAME_CHUNK) {
    const { data } = await supabase
      .from('athlete_profiles')
      .select('id, full_name')
      .in('id', userIds.slice(i, i + NAME_CHUNK))
      .returns<NameRow[]>();
    for (const n of data ?? []) nameById.set(n.id, n.full_name);
  }

  const answersByResponse = new Map<string, Record<string, string | number>>();
  for (const a of answerRows) {
    if (!answersByResponse.has(a.response_id)) answersByResponse.set(a.response_id, {});
    answersByResponse.get(a.response_id)![a.question_id] = a.answer_value;
  }

  const answeredQuestionIds = new Set(answerRows.map((a) => a.question_id));
  // Preguntas inactivas solo si alguien alcanzó a responderlas.
  const questions: SurveyQuestion[] = questionRows
    .filter((q) => q.is_active || answeredQuestionIds.has(q.id))
    .map((q) => ({
      id: q.id,
      questionText: q.question_text,
      questionType: q.question_type,
      options: q.options,
      scaleMin: q.scale_min,
      scaleMax: q.scale_max,
      sortOrder: q.sort_order,
      isActive: q.is_active,
    }));

  const respondents: SurveyRespondent[] = responseRows
    .map((r) => ({
      responseId: r.id,
      userId: r.user_id,
      fullName: nameById.get(r.user_id) ?? '—',
      submittedAt: r.submitted_at,
      answers: answersByResponse.get(r.id) ?? {},
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName) || a.submittedAt.localeCompare(b.submittedAt));

  return {
    ok: true,
    data: {
      template,
      questions,
      respondents,
      summaries: summarizeSurvey(questions, respondents),
      seasonsWithData,
      selectedSeason: season ?? null,
    },
  };
}

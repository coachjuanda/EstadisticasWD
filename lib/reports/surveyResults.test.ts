import { beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import { createFakeSupabase, MAX_ROWS, type FakeDb } from '@/lib/testing/fakeSupabase';
import { getActiveMembership } from '@/lib/auth/activeMembership';
import { loadSurveyResults, summarizeSurvey, type SurveyQuestion, type SurveyRespondent } from './surveyResults';
import { buildSurveyResultsExcel } from './excel/surveyResultsExcel';

vi.mock('@/lib/auth/activeMembership', () => ({ getActiveMembership: vi.fn() }));
const asRole = (role: string) => vi.mocked(getActiveMembership).mockResolvedValue({ role } as never);

const q = (id: string, type: SurveyQuestion['questionType'], extra: Partial<SurveyQuestion> = {}): SurveyQuestion => ({
  id,
  questionText: `Pregunta ${id}`,
  questionType: type,
  options: null,
  scaleMin: 1,
  scaleMax: 5,
  sortOrder: 1,
  isActive: true,
  ...extra,
});
const person = (fullName: string, answers: Record<string, string | number>): SurveyRespondent => ({
  responseId: `r-${fullName}`,
  userId: `u-${fullName}`,
  fullName,
  submittedAt: '2026-12-05T15:00:00Z',
  answers,
});

describe('summarizeSurvey', () => {
  it('escala: promedio (2 decimales) y cuántos eligieron cada valor del rango', () => {
    const [{ summary }] = summarizeSurvey([q('e', 'escala')], [person('A', { e: 5 }), person('B', { e: 4 }), person('C', { e: 4 })]);
    expect(summary).toEqual({
      kind: 'escala',
      answered: 3,
      average: 4.33,
      distribution: [
        { value: 1, count: 0, pct: 0 },
        { value: 2, count: 0, pct: 0 },
        { value: 3, count: 0, pct: 0 },
        { value: 4, count: 2, pct: 67 },
        { value: 5, count: 1, pct: 33 },
      ],
    });
  });

  it('escala 0-10 (recomendación) usa su propio rango; sin respuestas el promedio queda vacío', () => {
    const [{ summary }] = summarizeSurvey([q('nps', 'escala', { scaleMin: 0, scaleMax: 10 })], [person('A', {})]);
    expect(summary.kind === 'escala' && [summary.average, summary.distribution.length, summary.answered]).toEqual([null, 11, 0]);
  });

  it('opción múltiple: % sobre quienes respondieron, todas las opciones en orden y valores viejos al final', () => {
    const question = q('m', 'opcion_multiple', { options: ['Sí', 'No', 'No estoy seguro/a'] });
    const [{ summary }] = summarizeSurvey(
      [question],
      [person('A', { m: 'Sí' }), person('B', { m: 'Sí' }), person('C', { m: 'Tal vez' }), person('D', {})]
    );
    expect(summary).toEqual({
      kind: 'opcion_multiple',
      answered: 3,
      options: [
        { option: 'Sí', count: 2, pct: 67 },
        { option: 'No', count: 0, pct: 0 },
        { option: 'No estoy seguro/a', count: 0, pct: 0 },
        { option: 'Tal vez', count: 1, pct: 33 }, // ya no está entre las opciones: no se pierde
      ],
    });
  });

  it('texto libre: lista con el nombre de quien respondió, sin vacíos ni espacios sobrantes', () => {
    const [{ summary }] = summarizeSurvey(
      [q('t', 'texto_libre')],
      [person('Ana', { t: '  Más partidos  ' }), person('Beto', { t: '   ' }), person('Caro', {})]
    );
    expect(summary).toEqual({ kind: 'texto_libre', answered: 1, texts: [{ fullName: 'Ana', text: 'Más partidos' }] });
  });
});

// --- Cargador con base de datos simulada ----------------------------------

const T = 'tpl-padres';
const question = (id: string, sort_order: number, question_type: string, extra: object = {}) => ({
  id,
  template_id: T,
  question_text: `Pregunta ${id}`,
  question_type,
  options: null,
  scale_min: 1,
  scale_max: 5,
  sort_order,
  is_active: true,
  ...extra,
});

function db(respondentCount = 3): FakeDb {
  const responses = Array.from({ length: respondentCount }, (_, i) => ({
    id: `resp-${String(i).padStart(3, '0')}`,
    template_id: T,
    user_id: `user-${i}`,
    submitted_at: `2026-12-0${(i % 5) + 1}T15:00:00Z`,
  }));
  const answers = responses.flatMap((r, i) => [
    { id: `${r.id}-a1`, response_id: r.id, question_id: 'q1', answer_value: (i % 5) + 1, survey_responses: { template_id: T } },
    { id: `${r.id}-a2`, response_id: r.id, question_id: 'q2', answer_value: i % 2 ? 'No' : 'Sí', survey_responses: { template_id: T } },
  ]);
  return {
    survey_templates: [
      { id: T, title: 'Encuesta — Padres', target: 'padre' },
      { id: 'otra', title: 'Otra', target: 'deportista' },
    ],
    survey_questions: [
      question('q2', 2, 'opcion_multiple', { options: ['Sí', 'No'] }),
      question('q1', 1, 'escala'),
      question('q3', 3, 'texto_libre', { is_active: false }), // inactiva y sin respuestas: no se muestra
      question('qx', 1, 'escala', { template_id: 'otra' }),
    ],
    survey_responses: [...responses, { id: 'ajena', template_id: 'otra', user_id: 'user-0', submitted_at: '2026-12-01T00:00:00Z' }],
    survey_answers: [
      ...answers,
      // Respuesta de OTRA encuesta: nunca debe sumar aquí.
      { id: 'z-ajena', response_id: 'ajena', question_id: 'qx', answer_value: 1, survey_responses: { template_id: 'otra' } },
    ],
    athlete_profiles: Array.from({ length: respondentCount }, (_, i) => ({ id: `user-${i}`, full_name: `Familia ${String(i).padStart(3, '0')}` })),
  };
}

beforeEach(() => {
  asRole('admin');
});

describe('loadSurveyResults', () => {
  it('arma respuestas por persona (con nombre) y el resumen, solo de esta encuesta', async () => {
    const { client } = createFakeSupabase(db());
    const res = await loadSurveyResults(client, T);
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.questions.map((x) => x.id)).toEqual(['q1', 'q2']);
    expect(res.data.respondents.map((r) => [r.fullName, r.answers])).toEqual([
      ['Familia 000', { q1: 1, q2: 'Sí' }],
      ['Familia 001', { q1: 2, q2: 'No' }],
      ['Familia 002', { q1: 3, q2: 'Sí' }],
    ]);
    expect(res.data.summaries[0].summary).toMatchObject({ kind: 'escala', answered: 3, average: 2 });
  });

  it(`trae TODAS las respuestas aunque pasen el tope de ${MAX_ROWS} filas por consulta`, async () => {
    // 700 personas x 2 preguntas = 1400 respuestas individuales.
    const { client } = createFakeSupabase(db(700));
    const res = await loadSurveyResults(client, T);
    if (!res.ok) throw new Error('debía cargar');
    expect(res.data.respondents).toHaveLength(700);
    expect(res.data.summaries.map((s) => s.summary.answered)).toEqual([700, 700]);
    expect(res.data.respondents.every((r) => r.fullName !== '—')).toBe(true);
  });

  it('una pregunta inactiva que alguien alcanzó a responder sí aparece', async () => {
    const base = db(1);
    base.survey_answers.push({ id: 'x', response_id: 'resp-000', question_id: 'q3', answer_value: 'Hola', survey_responses: { template_id: T } });
    const res = await loadSurveyResults(createFakeSupabase(base).client, T);
    expect(res.ok && res.data.questions.map((x) => [x.id, x.isActive])).toEqual([
      ['q1', true],
      ['q2', true],
      ['q3', false],
    ]);
  });

  it.each([['coach'], ['deportista'], ['scorekeeper']])('rol %s -> no autorizado (las respuestas no son anónimas)', async (role) => {
    asRole(role);
    expect(await loadSurveyResults(createFakeSupabase(db()).client, T)).toEqual({ ok: false, reason: 'unauthorized' });
  });

  it('encuesta inexistente -> not_found', async () => {
    expect(await loadSurveyResults(createFakeSupabase(db()).client, 'nope')).toEqual({ ok: false, reason: 'not_found' });
  });
});

describe('buildSurveyResultsExcel', () => {
  it('genera las hojas Resumen y Respuestas con una fila por persona y una columna por pregunta', async () => {
    const res = await loadSurveyResults(createFakeSupabase(db()).client, T);
    if (!res.ok) throw new Error('debía cargar');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildSurveyResultsExcel(res.data)) as unknown as ArrayBuffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual(['Resumen', 'Respuestas']);
    const sheet = wb.getWorksheet('Respuestas')!;
    expect(sheet.getRow(1).values).toEqual([undefined, 'Nombre', 'Fecha', '1. Pregunta q1', '2. Pregunta q2']);
    expect(sheet.rowCount).toBe(4); // encabezado + 3 personas
    expect([sheet.getCell('A2').value, sheet.getCell('C2').value, sheet.getCell('D2').value]).toEqual(['Familia 000', 1, 'Sí']);

    const resumen = wb.getWorksheet('Resumen')!;
    const texts = resumen.getSheetValues().flat().filter((v) => typeof v === 'string');
    expect(texts).toEqual(expect.arrayContaining(['Encuesta — Padres', '1. Pregunta q1', 'Promedio', '2. Pregunta q2']));
  });
});

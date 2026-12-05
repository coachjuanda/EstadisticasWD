import ExcelJS from 'exceljs';
import type { SurveyResultsData } from '../surveyResults';

const TARGET_LABELS: Record<string, string> = { deportista: 'Jugadores', padre: 'Padres' };
const TYPE_LABELS: Record<string, string> = { escala: 'Escala', opcion_multiple: 'Opción múltiple', texto_libre: 'Texto libre' };

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' });
}

export async function buildSurveyResultsExcel(data: SurveyResultsData): Promise<Buffer> {
  const { template, questions, respondents, summaries } = data;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Hockey.One';

  // --- Hoja 1: Resumen por pregunta ---------------------------------------
  const summary = workbook.addWorksheet('Resumen');
  summary.addRow([template.title]);
  summary.getRow(1).font = { bold: true, size: 14 };
  summary.addRow(['Dirigida a', TARGET_LABELS[template.target] ?? template.target]);
  summary.addRow(['Respuestas', respondents.length]);
  summary.addRow([]);

  summaries.forEach(({ question, summary: s }, index) => {
    const header = summary.addRow([`${index + 1}. ${question.questionText}`]);
    header.font = { bold: true };
    summary.addRow(['Tipo', TYPE_LABELS[question.questionType] ?? question.questionType, 'Respondieron', s.answered]);

    if (s.kind === 'escala') {
      summary.addRow(['Promedio', s.average ?? '—']);
      summary.addRow(['Valor', 'Personas', '%']).font = { italic: true };
      for (const d of s.distribution) summary.addRow([d.value, d.count, `${d.pct}%`]);
    } else if (s.kind === 'opcion_multiple') {
      summary.addRow(['Opción', 'Personas', '%']).font = { italic: true };
      for (const o of s.options) summary.addRow([o.option, o.count, `${o.pct}%`]);
    } else {
      summary.addRow(['Persona', 'Respuesta']).font = { italic: true };
      for (const t of s.texts) {
        const row = summary.addRow([t.fullName, t.text]);
        row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
      }
    }
    summary.addRow([]);
  });
  summary.getColumn(1).width = 34;
  summary.getColumn(2).width = 60;
  summary.getColumn(3).width = 14;
  summary.getColumn(4).width = 10;

  // --- Hoja 2: una fila por persona, una columna por pregunta -------------
  const sheet = workbook.addWorksheet('Respuestas');
  const headerRow = sheet.addRow(['Nombre', 'Fecha', ...questions.map((q, i) => `${i + 1}. ${q.questionText}`)]);
  headerRow.font = { bold: true };
  headerRow.alignment = { wrapText: true, vertical: 'top' };
  for (const r of respondents) {
    sheet.addRow([r.fullName, formatDateTime(r.submittedAt), ...questions.map((q) => r.answers[q.id] ?? '')]);
  }
  sheet.getColumn(1).width = 30;
  sheet.getColumn(2).width = 20;
  questions.forEach((q, i) => {
    sheet.getColumn(i + 3).width = q.questionType === 'texto_libre' ? 45 : 18;
  });
  sheet.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: questions.length + 2 } };

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

import { createClient } from '@/lib/supabase/server';
import { loadSurveyResults } from '@/lib/reports/surveyResults';
import { buildSurveyResultsExcel } from '@/lib/reports/excel/surveyResultsExcel';
import { ALL_SEASONS, SEASON_PARAM, resolveSeason } from '@/lib/seasons';

export async function GET(request: Request, { params }: { params: Promise<{ templateId: string }> }) {
  const { templateId } = await params;
  // Sin temporada en la URL = todas (la pantalla siempre la manda).
  const season = resolveSeason(new URL(request.url).searchParams.get(SEASON_PARAM) ?? ALL_SEASONS, { allowAll: true });
  const supabase = await createClient();

  // loadSurveyResults exige rol admin (las respuestas no son anónimas).
  const result = await loadSurveyResults(supabase, templateId, season);
  if (!result.ok) {
    return new Response('No autorizado', { status: result.reason === 'not_found' ? 404 : 403 });
  }

  const buffer = await buildSurveyResultsExcel(result.data);
  const filename = `respuestas-${result.data.template.title}${season ? `-${season}` : ''}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9-]+/g, '-')
    .replace(/-+$/g, '');

  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}.xlsx"`,
    },
  });
}

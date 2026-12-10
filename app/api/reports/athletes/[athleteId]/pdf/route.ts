import { renderToBuffer } from '@react-pdf/renderer';
import { createClient } from '@/lib/supabase/server';
import { loadAthleteProfile } from '@/lib/reports/athleteProfile';
import { ALL_SEASONS, SEASON_PARAM, resolveSeason } from '@/lib/seasons';
import { AthleteProfilePdf } from '@/lib/reports/pdf/AthleteProfilePdf';

export async function GET(request: Request, { params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  const searchParams = new URL(request.url).searchParams;
  const tournamentId = searchParams.get('tournament_id') ?? undefined;
  const sport = searchParams.get('sport') ?? undefined;
  // Sin temporada en la URL = toda la historia (los links de la página
  // siempre la mandan).
  const season = resolveSeason(searchParams.get(SEASON_PARAM) ?? ALL_SEASONS, { allowAll: true });
  const supabase = await createClient();

  const result = await loadAthleteProfile(supabase, athleteId, tournamentId, undefined, sport, season);
  if (!result.ok) {
    return new Response('No autorizado', { status: result.reason === 'not_found' ? 404 : 403 });
  }

  const buffer = await renderToBuffer(AthleteProfilePdf({ athlete: result.data }));
  const filename = `perfil-${result.data.fullName}`.replace(/[^a-zA-Z0-9-]+/g, '-');

  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}.pdf"`,
    },
  });
}

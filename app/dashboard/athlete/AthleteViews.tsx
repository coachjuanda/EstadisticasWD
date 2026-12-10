import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { groupMatchesByTournament, indexOfMostRecentGroup } from '@/lib/matches/groupByTournament';
import { TournamentGroupAccordion } from '../TournamentGroupAccordion';
import { SeasonPicker } from '../SeasonPicker';
import { currentSeason, matchSeason, seasonOf, seasonOptions } from '@/lib/seasons';

// Vistas del deportista compartidas por dos rutas:
//   - /dashboard/athlete/*                    el deportista viendo lo suyo
//   - /dashboard/admin/view-as/[athleteId]/*  el admin viendo "como" ese
//                                             deportista (solo lectura)
// Reciben el athleteId explícito en vez de sacarlo de la sesión, así ambas
// rutas muestran exactamente lo mismo. RLS deja al admin leer todo esto
// dentro de su club, y al deportista solo lo suyo.
//
// Temporadas: lo jugado, las evaluaciones y las encuestas se muestran de
// una temporada (semestre) a la vez -- la actual por defecto -- con un
// selector para ver las anteriores. `season` siempre llega resuelto
// (resolveSeason) y seasonHref arma el link a otra temporada.

// --- Partidos ---------------------------------------------------------------

type MatchInfo = {
  id: string;
  scheduled_at: string;
  location: string | null;
  away_team_name: string;
  status: string;
  tournament_id: string;
  teams: { name: string } | null;
  tournaments: { name: string; start_date?: string | null } | null;
};

type StatsRow = { match_id: string; matches: MatchInfo | null };
type RosterTeamRow = { rosters: { team_id: string } | null };

const STATUS_LABELS: Record<string, string> = {
  programado: 'Programado',
  en_vivo: 'En vivo',
  finalizado: 'Finalizado',
};

function MatchCard({ m }: { m: MatchInfo }) {
  return (
    <a
      href={`/dashboard/reports/matches/${m.id}`}
      className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4 hover:border-brand-blue"
    >
      <div>
        <p className="font-medium text-neutral-900">
          {m.teams?.name ?? '—'} vs {m.away_team_name}
        </p>
        <p className="text-sm text-neutral-500">
          {new Date(m.scheduled_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
          {m.location ? ` · ${m.location}` : ''}
        </p>
      </div>
      <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs text-neutral-600">
        {STATUS_LABELS[m.status] ?? m.status}
      </span>
    </a>
  );
}

export async function AthleteMatchesView({
  athleteId,
  backHref,
  season,
  seasonHref,
}: {
  athleteId: string;
  backHref: string;
  season: string;
  seasonHref: (season: string) => string;
}) {
  const supabase = await createClient();

  // "Próximos" sale de matches directo (vía los equipos del deportista, por
  // roster_players -> rosters) -- NO de match_player_stats, que recién se
  // puebla cuando un partido pasa a en_vivo (trg_populate_match_player_stats_
  // on_live). Un partido "programado" nunca tiene filas ahí todavía, así que
  // consultar solo por esa tabla dejaba afuera cualquier partido futuro.
  const { data: rosterTeams } = await supabase
    .from('roster_players')
    .select('rosters(team_id)')
    .eq('athlete_id', athleteId)
    .returns<RosterTeamRow[]>();

  const teamIds = [...new Set((rosterTeams ?? []).map((r) => r.rosters?.team_id).filter((id): id is string => !!id))];

  const [{ data: upcomingRows }, { data: playedRows }] = await Promise.all([
    teamIds.length > 0
      ? supabase
          .from('matches')
          .select('id, scheduled_at, location, away_team_name, status, tournament_id, teams(name), tournaments(name)')
          .in('home_team_id', teamIds)
          .eq('status', 'programado')
          .order('scheduled_at', { ascending: true })
          .returns<MatchInfo[]>()
      : Promise.resolve({ data: [] as MatchInfo[] }),
    // "Jugados" -- historial real de partidos donde participó (no solo los
    // que jugó su equipo): match_player_stats + participated.
    supabase
      .from('match_player_stats')
      .select(
        'match_id, matches(id, scheduled_at, location, away_team_name, status, tournament_id, teams(name), tournaments(name, start_date))'
      )
      .eq('athlete_id', athleteId)
      .eq('participated', true)
      .returns<StatsRow[]>(),
  ]);

  const upcomingList = upcomingRows ?? [];
  // Jugados: solo los de la temporada elegida (por inicio del torneo).
  const allPlayed = (playedRows ?? []).map((r) => r.matches).filter((m): m is NonNullable<typeof m> => m !== null);
  const playedSeasonOf = (m: MatchInfo) =>
    matchSeason({ scheduled_at: m.scheduled_at, tournamentStart: m.tournaments?.start_date });
  const playedSeasons = seasonOptions(allPlayed.map(playedSeasonOf).filter((x): x is string => !!x));
  const playedList = allPlayed
    .filter((m) => playedSeasonOf(m) === season)
    .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());

  const upcomingGroups = groupMatchesByTournament(upcomingList);
  const upcomingDefaultOpenIdx = indexOfMostRecentGroup(upcomingGroups);
  const playedGroups = groupMatchesByTournament(playedList);
  const playedDefaultOpenIdx = indexOfMostRecentGroup(playedGroups);

  return (
    <div className="mx-auto max-w-2xl p-6">
      <Link href={backHref} className="mb-4 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
      <h1 className="text-xl font-semibold text-neutral-900">Mis partidos</h1>

      <h2 className="mt-6 text-sm font-semibold text-neutral-700">Próximos</h2>
      <div className="mt-2 flex flex-col gap-3">
        {upcomingGroups.map((group, idx) => (
          <TournamentGroupAccordion
            key={group.tournamentId}
            name={group.tournamentName}
            matchCount={group.matches.length}
            defaultOpen={idx === upcomingDefaultOpenIdx}
          >
            {group.matches.map((m) => (
              <MatchCard key={m.id} m={m} />
            ))}
          </TournamentGroupAccordion>
        ))}
        {upcomingList.length === 0 && (
          <p className="text-sm text-neutral-500">No tienes partidos programados por ahora.</p>
        )}
      </div>

      <h2 className="mt-8 text-sm font-semibold text-neutral-700">Jugados</h2>
      <SeasonPicker options={playedSeasons} selected={season} hrefFor={seasonHref} />
      <div className="mt-3 flex flex-col gap-3">
        {playedGroups.map((group, idx) => (
          <TournamentGroupAccordion
            key={group.tournamentId}
            name={group.tournamentName}
            matchCount={group.matches.length}
            defaultOpen={idx === playedDefaultOpenIdx}
          >
            {group.matches.map((m) => (
              <MatchCard key={m.id} m={m} />
            ))}
          </TournamentGroupAccordion>
        ))}
        {playedList.length === 0 && (
          <p className="text-sm text-neutral-500">No tienes partidos jugados en esta temporada.</p>
        )}
      </div>

      <Link href={backHref} className="mt-8 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
    </div>
  );
}

// --- Evaluaciones -------------------------------------------------------------

type ReportRow = {
  id: string;
  report_date: string;
  coach_id: string;
  divisions: { name: string } | null;
};
type CoachName = { id: string; full_name: string };

export async function AthleteEvaluationsView({
  athleteId,
  backHref,
  reportHref,
  season,
  seasonHref,
}: {
  athleteId: string;
  backHref: string;
  reportHref: (reportId: string) => string;
  season: string;
  seasonHref: (season: string) => string;
}) {
  const supabase = await createClient();

  const { data: reports } = await supabase
    .from('evaluation_reports')
    .select('id, report_date, coach_id, divisions(name)')
    .eq('athlete_id', athleteId)
    .order('report_date', { ascending: false })
    .returns<ReportRow[]>();

  const allReports = reports ?? [];
  const reportSeasons = seasonOptions(allReports.map((r) => seasonOf(r.report_date)));
  const reportList = allReports.filter((r) => seasonOf(r.report_date) === season);

  // profiles no se puede leer completo salvo que seas tú mismo o admin --
  // coach_names es la vista reducida (solo id + nombre) para mostrar quién
  // hizo cada evaluación.
  const coachIds = [...new Set(reportList.map((r) => r.coach_id))];
  const { data: coaches } =
    coachIds.length > 0
      ? await supabase.from('coach_names').select('id, full_name').in('id', coachIds).returns<CoachName[]>()
      : { data: [] as CoachName[] };
  const coachNameById = new Map((coaches ?? []).map((c) => [c.id, c.full_name]));

  return (
    <div className="mx-auto max-w-2xl p-6">
      <Link href={backHref} className="mb-4 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
      <h1 className="text-xl font-semibold text-neutral-900">Mis evaluaciones</h1>
      <SeasonPicker options={reportSeasons} selected={season} hrefFor={seasonHref} />

      <div className="mt-6 flex flex-col gap-3">
        {reportList.map((r) => (
          <a
            key={r.id}
            href={reportHref(r.id)}
            className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4 hover:border-brand-blue"
          >
            <div>
              <p className="font-medium text-neutral-900">
                {new Date(`${r.report_date}T12:00:00`).toLocaleDateString('es-CO', { dateStyle: 'long' })}
              </p>
              <p className="text-sm text-neutral-500">
                {r.divisions?.name ?? '—'} · Evaluado por {coachNameById.get(r.coach_id) ?? '—'}
              </p>
            </div>
          </a>
        ))}
        {reportList.length === 0 && (
          <p className="text-sm text-neutral-500">No tienes evaluaciones en esta temporada.</p>
        )}
      </div>

      <Link href={backHref} className="mt-8 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
    </div>
  );
}

// --- Encuestas ----------------------------------------------------------------

type TemplateRow = { id: string; title: string; target: string };

const TARGET_LABELS: Record<string, string> = {
  deportista: 'Deportistas',
  padre: 'Padres',
};

// Cada encuesta se responde una vez por temporada: el estado
// (Pendiente/Respondida) es el de la temporada elegida. En una temporada
// pasada sin respuesta dice "No respondida" -- ya no se puede responder.
export async function AthleteSurveysView({
  athleteId,
  backHref,
  surveyHref,
  season,
  seasonHref,
}: {
  athleteId: string;
  backHref: string;
  surveyHref: (templateId: string) => string;
  season: string;
  seasonHref: (season: string) => string;
}) {
  const supabase = await createClient();

  const [{ data: templates }, { data: responses }] = await Promise.all([
    supabase.from('survey_templates').select('id, title, target').returns<TemplateRow[]>(),
    supabase
      .from('survey_responses')
      .select('template_id, season')
      .eq('user_id', athleteId)
      .returns<{ template_id: string; season: string }[]>(),
  ]);

  const responseList = responses ?? [];
  const answeredIds = new Set(responseList.filter((r) => r.season === season).map((r) => r.template_id));
  const isCurrent = season === currentSeason();
  const templateList = templates ?? [];

  return (
    <div className="mx-auto max-w-2xl p-6">
      <Link href={backHref} className="mb-4 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
      <h1 className="text-xl font-semibold text-neutral-900">Encuestas</h1>
      <SeasonPicker
        options={seasonOptions(responseList.map((r) => r.season))}
        selected={season}
        hrefFor={seasonHref}
      />

      <div className="mt-6 flex flex-col gap-3">
        {templateList.map((t) => {
          const answered = answeredIds.has(t.id);
          return (
            <a
              key={t.id}
              href={surveyHref(t.id)}
              className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4 hover:border-brand-blue"
            >
              <div>
                <p className="font-medium text-neutral-900">{t.title}</p>
                <p className="text-sm text-neutral-500">Dirigida a {TARGET_LABELS[t.target] ?? t.target}</p>
              </div>
              <span
                className={
                  answered
                    ? 'rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700'
                    : isCurrent
                      ? 'rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700'
                      : 'rounded-full bg-neutral-200 px-2 py-0.5 text-xs text-neutral-600'
                }
              >
                {answered ? 'Respondida' : isCurrent ? 'Pendiente' : 'No respondida'}
              </span>
            </a>
          );
        })}
        {templateList.length === 0 && <p className="text-sm text-neutral-500">No hay encuestas disponibles.</p>}
      </div>

      <Link href={backHref} className="mt-8 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
    </div>
  );
}

// Respuestas ya enviadas, en solo lectura. Lo ve el deportista cuando ya
// respondió, y el admin en "ver como deportista".
export function SurveyAnswersView({
  title,
  description,
  note,
  questions,
  answerByQuestion,
  backHref,
}: {
  title: string;
  description: string | null;
  note: string;
  questions: { id: string; question_text: string }[];
  answerByQuestion: Map<string, unknown>;
  backHref: string;
}) {
  return (
    <div className="mx-auto max-w-xl p-6">
      <Link href={backHref} className="mb-4 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
      <h1 className="text-xl font-semibold text-neutral-900">{title}</h1>
      {description && <p className="mt-1 whitespace-pre-line text-sm text-neutral-500">{description}</p>}
      <p className="mt-1 text-sm text-neutral-500">{note}</p>
      <div className="mt-4 flex flex-col gap-3">
        {questions.map((q) => (
          <div key={q.id} className="rounded-xl border border-neutral-200 p-3">
            <p className="text-sm font-medium text-neutral-900">{q.question_text}</p>
            <p className="text-sm text-neutral-600">{String(answerByQuestion.get(q.id) ?? '—')}</p>
          </div>
        ))}
      </div>
      <Link href={backHref} className="mt-8 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
    </div>
  );
}

// --- Inicio -------------------------------------------------------------------

// Los 4 botones del inicio del deportista. basePath cambia según quién mira:
// "/dashboard/athlete" o "/dashboard/admin/view-as/<id>".
export function AthleteHomeLinks({ basePath, profileHref }: { basePath: string; profileHref: string }) {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-3">
      <Link
        href={`${basePath}/evaluations`}
        className="rounded-lg bg-brand-orange px-4 py-2 text-sm font-semibold text-white hover:bg-brand-orange-hover"
      >
        Ver mis evaluaciones
      </Link>
      <Link
        href={profileHref}
        className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"
      >
        Mi perfil
      </Link>
      <Link
        href={`${basePath}/matches`}
        className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"
      >
        Mis partidos
      </Link>
      <Link
        href={`${basePath}/surveys`}
        className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"
      >
        Encuestas
      </Link>
    </div>
  );
}

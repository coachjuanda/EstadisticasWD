import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loadAthleteProfile } from '@/lib/reports/athleteProfile';
import { safeViewAsBack } from '@/lib/auth/viewAs';
import { ALL_SEASONS, SEASON_PARAM, resolveSeason, seasonLabel, seasonOptions } from '@/lib/seasons';
import { SeasonPicker } from '../../../SeasonPicker';

const MONTH_FORMATTER = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });

function monthLabel(month: string) {
  // month viene como "YYYY-MM" -- se ancla al día 2 para evitar corrimientos
  // de zona horaria que muestren el mes anterior.
  const label = MONTH_FORMATTER.format(new Date(`${month}-02T00:00:00`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Arma el query string preservando el deporte activo, la temporada y el
// "volver" -- así cambiar de torneo o de mes de asistencia nunca hace
// "saltar" de deporte o de temporada por accidente.
function buildAthleteQuery(params: {
  season?: string | null;
  back?: string | null;
  sport?: string | null;
  tournament_id?: string | null;
  attendance_month?: string | null;
}) {
  const qs = new URLSearchParams();
  if (params.season) qs.set(SEASON_PARAM, params.season);
  if (params.sport) qs.set('sport', params.sport);
  if (params.tournament_id) qs.set('tournament_id', params.tournament_id);
  if (params.attendance_month) qs.set('attendance_month', params.attendance_month);
  if (params.back) qs.set('back', params.back);
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export default async function AthleteProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ athleteId: string }>;
  searchParams: Promise<{
    sport?: string;
    tournament_id?: string;
    attendance_month?: string;
    back?: string;
    temporada?: string;
  }>;
}) {
  const { athleteId } = await params;
  const {
    sport: sportFilter,
    tournament_id: tournamentFilter,
    attendance_month: attendanceMonthFilter,
    back,
    temporada,
  } = await searchParams;
  const safeBack = safeViewAsBack(back);
  const backHref = safeBack ?? '/dashboard';
  // Por defecto, la temporada actual; "todas" = toda la historia.
  const season = resolveSeason(temporada, { allowAll: true });
  const seasonParam = season ?? ALL_SEASONS;
  const supabase = await createClient();

  const result = await loadAthleteProfile(
    supabase,
    athleteId,
    tournamentFilter,
    attendanceMonthFilter,
    sportFilter,
    season
  );
  if (!result.ok) redirect('/dashboard?error=unauthorized');
  const athlete = result.data;
  const scopeLabel = season ? `temporada ${seasonLabel(season)}` : 'toda la historia';

  // Query base para los links de esta página: misma temporada y mismo
  // "volver"; cada link agrega lo suyo.
  const q = (extra: { sport?: string | null; tournament_id?: string | null; attendance_month?: string | null }) =>
    buildAthleteQuery({ season: seasonParam, back: safeBack, ...extra });

  const exportQuery = buildAthleteQuery({
    season: seasonParam,
    sport: athlete.selectedSport,
    tournament_id: athlete.selectedTournamentId,
  });

  return (
    <div className="mx-auto w-full max-w-2xl p-6">
      <Link href={backHref} className="mb-4 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-neutral-900">{athlete.fullName}</h1>
        <div className="flex gap-2">
          <a
            href={`/api/reports/athletes/${athleteId}/pdf${exportQuery}`}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"
          >
            Descargar PDF
          </a>
          <a
            href={`/api/reports/athletes/${athleteId}/excel${exportQuery}`}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"
          >
            Descargar Excel
          </a>
        </div>
      </div>
      <p className="mt-1 text-sm text-neutral-500">
        {athlete.positionLabel}
        {athlete.teams.length > 0 && (
          <>
            {' · '}
            {athlete.teams.join(', ')}
          </>
        )}
      </p>

      <SeasonPicker
        options={seasonOptions(athlete.seasonsWithData)}
        selected={season}
        allowAll
        // Cambiar de temporada mantiene el deporte pero limpia torneo y mes,
        // que pueden no existir en la otra temporada.
        hrefFor={(s) =>
          `/dashboard/reports/athletes/${athleteId}${buildAthleteQuery({ season: s, back: safeBack, sport: athlete.selectedSport })}`
        }
      />

      {/* Asistencia a entrenamientos: un solo número, independiente de las
          tabs de deporte de más abajo -- un entrenamiento convoca a toda una
          categoría sin distinguir en qué deporte compite cada deportista. */}
      {athlete.attendancePct !== null && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-700">Asistencia a entrenamientos</h2>
            <form method="GET" className="flex items-end gap-2">
              <input type="hidden" name={SEASON_PARAM} value={seasonParam} />
              {safeBack && <input type="hidden" name="back" value={safeBack} />}
              {athlete.selectedSport && <input type="hidden" name="sport" value={athlete.selectedSport} />}
              {tournamentFilter && <input type="hidden" name="tournament_id" value={tournamentFilter} />}
              <div className="flex flex-col gap-1">
                <label className="text-xs text-neutral-500" htmlFor="attendance-month">
                  Mes
                </label>
                <select
                  id="attendance-month"
                  name="attendance_month"
                  defaultValue={athlete.selectedAttendanceMonth ?? ''}
                  className="rounded-lg border border-neutral-300 px-2 py-1 text-sm"
                >
                  <option value="">{season ? 'Toda la temporada' : 'Acumulado (todo)'}</option>
                  {athlete.attendanceMonthOptions.map((m) => (
                    <option key={m} value={m}>
                      {monthLabel(m)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
              >
                Ver
              </button>
            </form>
          </div>

          {athlete.selectedAttendanceMonth ? (
            <div className="mt-2 flex items-center gap-4 rounded-xl border border-neutral-200 p-4">
              <p className="text-3xl font-bold tabular-nums text-neutral-900">
                {athlete.attendanceMonthPct !== null ? `${athlete.attendanceMonthPct}%` : '—'}
              </p>
              <p className="text-sm text-neutral-500">
                {athlete.attendanceMonthTotal > 0
                  ? `${athlete.attendanceMonthPresent} de ${athlete.attendanceMonthTotal} convocatorias en ${monthLabel(athlete.selectedAttendanceMonth)}`
                  : `Sin convocatorias en ${monthLabel(athlete.selectedAttendanceMonth)}`}
              </p>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-4 rounded-xl border border-neutral-200 p-4">
              <p className="text-3xl font-bold tabular-nums text-neutral-900">{athlete.attendancePct}%</p>
              <p className="text-sm text-neutral-500">
                {athlete.attendancePresent} de {athlete.attendanceTotal} convocatorias ({scopeLabel})
              </p>
            </div>
          )}
          <div className="mt-3 flex flex-col gap-1">
            {athlete.recentTrainingSessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2 text-sm"
              >
                <span className="text-neutral-700">
                  {new Date(s.scheduledAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
                  {s.divisionNames && ` · ${s.divisionNames}`}
                </span>
                <span className={s.present ? 'font-medium text-green-700' : 'font-medium text-red-700'}>
                  {s.present ? 'Presente' : 'Ausente'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {athlete.availableSports.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {athlete.availableSports.map((s) => (
            <a
              key={s.sport}
              href={`/dashboard/reports/athletes/${athleteId}${q({ sport: s.sport })}`}
              className={
                athlete.selectedSport === s.sport
                  ? 'rounded-full bg-brand-blue px-3 py-1 font-semibold text-white'
                  : 'rounded-full border border-neutral-300 px-3 py-1 text-neutral-600 hover:bg-neutral-100'
              }
            >
              {s.label}
            </a>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <a
          href={`/dashboard/reports/athletes/${athleteId}${q({ sport: athlete.selectedSport })}`}
          className={!tournamentFilter ? 'font-semibold text-brand-blue' : 'text-neutral-500 hover:underline'}
        >
          {season ? 'Toda la temporada' : 'Acumulado'}
        </a>
        {athlete.tournamentsPlayed.map((t) => (
          <a
            key={t.id}
            href={`/dashboard/reports/athletes/${athleteId}${q({ sport: athlete.selectedSport, tournament_id: t.id })}`}
            className={tournamentFilter === t.id ? 'font-semibold text-brand-blue' : 'text-neutral-500 hover:underline'}
          >
            {t.name}
          </a>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {athlete.statCards.map((s) => (
          <div key={s.key} className="rounded-xl border border-neutral-200 p-3 text-center">
            <p className="text-xs text-neutral-500">{s.label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-neutral-900">{s.value}</p>
          </div>
        ))}
        {athlete.matchesInScope === 0 && (
          <p className="col-span-full text-sm text-neutral-500">{season ? 'Sin partidos registrados en esta temporada.' : 'Sin partidos registrados.'}</p>
        )}
      </div>

      {athlete.teamMemberships.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-neutral-700">Resumen de equipo</h2>
          <div className="mt-2 flex flex-col gap-2">
            {athlete.teamMemberships.map((m) => (
              <div
                key={m.rosterId}
                className="flex items-center justify-between rounded-xl border border-neutral-200 p-3 text-sm"
              >
                <span>
                  {m.teamName} · {m.tournamentName}
                </span>
                <a
                  href={`/dashboard/team-stats/${m.teamId}?tournament_id=${m.tournamentId}`}
                  className="text-brand-blue hover:underline"
                >
                  Dashboard →
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      <Link href={backHref} className="mt-8 inline-block text-sm text-neutral-500 hover:underline">
        ← Volver
      </Link>
    </div>
  );
}

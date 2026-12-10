// Temporadas del club: una por semestre, calendario fijo.
//   "2026-1" = enero a junio de 2026
//   "2026-2" = julio a diciembre de 2026
// No hay tabla de temporadas: la temporada de cualquier dato sale de su
// fecha (hora de Colombia), así nada hay que etiquetar a mano y el semestre
// nuevo aparece solo el 1 de enero / 1 de julio. Los datos viejos no se
// borran ni se mueven -- las pantallas muestran por defecto la temporada
// actual y dejan elegir las anteriores.

export const SEASON_PARAM = 'temporada';
export const ALL_SEASONS = 'todas';

const SEASON_RE = /^(\d{4})-([12])$/;
const CLUB_TZ = 'America/Bogota';

const YMD_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: CLUB_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// "YYYY-MM-DD" de una fecha en hora de Colombia. Si ya viene como fecha
// sola (columna date de Postgres) se usa tal cual, sin corrimientos.
function clubYmd(value: string | Date): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return YMD_FORMATTER.format(typeof value === 'string' ? new Date(value) : value);
}

export function seasonOf(value: string | Date): string {
  const ymd = clubYmd(value);
  const year = ymd.slice(0, 4);
  const month = Number(ymd.slice(5, 7));
  return `${year}-${month <= 6 ? 1 : 2}`;
}

export function currentSeason(now: Date = new Date()): string {
  return seasonOf(now);
}

export function isSeason(value: string | null | undefined): value is string {
  return !!value && SEASON_RE.test(value);
}

export function seasonLabel(season: string): string {
  const m = SEASON_RE.exec(season);
  if (!m) return season;
  return `${m[1]}-${m[2]} (${m[2] === '1' ? 'ene–jun' : 'jul–dic'})`;
}

// Temporada pedida en la URL, o la actual si no viene o no es válida.
// Con allowAll, "todas" se respeta y devuelve null (= sin filtro).
export function resolveSeason(
  param: string | null | undefined,
  { allowAll = false, now = new Date() }: { allowAll?: boolean; now?: Date } = {}
): string | null {
  if (allowAll && param === ALL_SEASONS) return null;
  return isSeason(param) ? param : currentSeason(now);
}

// Opciones del selector: las temporadas con datos más la actual (aunque
// todavía esté vacía), sin repetidas, más recientes primero.
export function seasonOptions(seasons: Iterable<string>, now: Date = new Date()): string[] {
  const set = new Set<string>([currentSeason(now)]);
  for (const s of seasons) if (isSeason(s)) set.add(s);
  return [...set].sort((a, b) => b.localeCompare(a));
}

// Un partido pertenece a la temporada en que EMPEZÓ su torneo -- así un
// torneo que cruza el 1 de julio no queda partido en dos. Sin fecha de
// torneo, cuenta la fecha del partido.
export function matchSeason(match: { scheduled_at?: string | null; tournamentStart?: string | null }): string | null {
  const ref = match.tournamentStart || match.scheduled_at;
  return ref ? seasonOf(ref) : null;
}

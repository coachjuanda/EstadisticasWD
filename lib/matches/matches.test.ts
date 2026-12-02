import { describe, expect, it } from 'vitest';
import { compareMatchesByUrgency } from './sortByUrgency';
import { formatDayHeading, groupMatchesByDay } from './groupByDay';
import { groupMatchesByTournament, indexOfMostRecentGroup } from './groupByTournament';
import { buildTournamentTabHref, isBaseMatchFilterActive, resolveTournamentSelection } from './tournamentTabs';
import { MATCH_STATUS_LABELS, matchStatusBadgeClass } from './status';

type M = { id: string; status: string; scheduled_at: string; tournament_id: string; tournaments: { name: string } | null };

const m = (id: string, status: string, scheduled_at: string, tournament_id = 't1', tournamentName: string | null = 'Liga'): M => ({
  id,
  status,
  scheduled_at,
  tournament_id,
  tournaments: tournamentName === null ? null : { name: tournamentName },
});

describe('compareMatchesByUrgency', () => {
  it('pone en vivo primero, luego programados (más próximo primero) y al final finalizados (más reciente primero)', () => {
    const list = [
      m('fin-viejo', 'finalizado', '2026-09-01T10:00:00Z'),
      m('prog-lejano', 'programado', '2026-12-20T10:00:00Z'),
      m('vivo', 'en_vivo', '2026-11-30T10:00:00Z'),
      m('fin-reciente', 'finalizado', '2026-11-29T10:00:00Z'),
      m('prog-proximo', 'programado', '2026-12-02T10:00:00Z'),
    ];
    expect(list.sort(compareMatchesByUrgency).map((x) => x.id)).toEqual([
      'vivo',
      'prog-proximo',
      'prog-lejano',
      'fin-reciente',
      'fin-viejo',
    ]);
  });

  it('manda al final un estado desconocido sin romper el orden', () => {
    const list = [m('raro', 'cancelado', '2026-01-01T00:00:00Z'), m('fin', 'finalizado', '2026-01-01T00:00:00Z')];
    expect(list.sort(compareMatchesByUrgency).map((x) => x.id)).toEqual(['fin', 'raro']);
  });
});

describe('groupMatchesByDay', () => {
  it('agrupa por día preservando el orden de entrada, dentro y entre grupos', () => {
    const groups = groupMatchesByDay([
      m('a', 'programado', '2026-12-05T09:00:00Z'),
      m('b', 'programado', '2026-12-03T09:00:00Z'),
      m('c', 'programado', '2026-12-05T15:00:00Z'),
    ]);
    expect(groups.map((g) => g.dateKey)).toEqual(['2026-12-05', '2026-12-03']);
    expect(groups[0].matches.map((x) => x.id)).toEqual(['a', 'c']);
  });

  it('devuelve lista vacía sin partidos', () => {
    expect(groupMatchesByDay([])).toEqual([]);
  });
});

describe('formatDayHeading', () => {
  it('muestra el día en español con la primera letra en mayúscula', () => {
    // 2026-12-05 es sábado.
    const heading = formatDayHeading('2026-12-05');
    expect(heading).toMatch(/^Sábado/);
    expect(heading).toContain('5');
    expect(heading.toLowerCase()).toContain('diciembre');
  });
});

describe('groupMatchesByTournament', () => {
  it('agrupa por torneo en orden de aparición y usa "Sin torneo" si falta el nombre', () => {
    const groups = groupMatchesByTournament([
      m('a', 'finalizado', '2026-10-01T00:00:00Z', 't2', 'Copa'),
      m('b', 'finalizado', '2026-10-02T00:00:00Z', 't1', 'Liga'),
      m('c', 'finalizado', '2026-10-03T00:00:00Z', 't2', 'Copa'),
      m('d', 'finalizado', '2026-10-04T00:00:00Z', 't3', null),
    ]);
    expect(groups.map((g) => [g.tournamentId, g.tournamentName, g.matches.map((x) => x.id)])).toEqual([
      ['t2', 'Copa', ['a', 'c']],
      ['t1', 'Liga', ['b']],
      ['t3', 'Sin torneo', ['d']],
    ]);
  });
});

describe('indexOfMostRecentGroup', () => {
  it('elige el torneo con el partido más reciente, sin importar el orden de la lista', () => {
    const groups = groupMatchesByTournament([
      m('a', 'finalizado', '2026-11-01T00:00:00Z', 't1'),
      m('b', 'finalizado', '2026-11-20T00:00:00Z', 't2'),
      m('c', 'finalizado', '2026-11-10T00:00:00Z', 't1'),
    ]);
    expect(indexOfMostRecentGroup(groups)).toBe(1);
  });

  it('devuelve 0 con un solo grupo o sin grupos', () => {
    expect(indexOfMostRecentGroup(groupMatchesByTournament([m('a', 'programado', '2026-01-01T00:00:00Z')]))).toBe(0);
    expect(indexOfMostRecentGroup([])).toBe(0);
  });
});

describe('resolveTournamentSelection', () => {
  const groups = groupMatchesByTournament([
    m('a', 'finalizado', '2026-11-01T00:00:00Z', 't1'),
    m('b', 'finalizado', '2026-11-20T00:00:00Z', 't2'),
  ]);

  it('sin pestaña elegida usa el torneo por defecto', () => {
    expect(resolveTournamentSelection(groups, 1, undefined)).toEqual({
      defaultTournamentId: 't2',
      selectedTournamentId: 't2',
      isAllSelected: false,
    });
  });

  it('"Todos" elegido a propósito (cadena vacía) gana sobre el defecto', () => {
    expect(resolveTournamentSelection(groups, 1, '')).toMatchObject({ selectedTournamentId: '', isAllSelected: true });
  });

  it('respeta un torneo elegido explícitamente', () => {
    expect(resolveTournamentSelection(groups, 1, 't1')).toMatchObject({ selectedTournamentId: 't1', isAllSelected: false });
  });

  it('sin partidos queda en "Todos"', () => {
    expect(resolveTournamentSelection([], 0, undefined)).toMatchObject({ selectedTournamentId: undefined, isAllSelected: true });
  });
});

describe('buildTournamentTabHref', () => {
  it('cambia solo el torneo y conserva el resto de filtros', () => {
    const href = buildTournamentTabHref(
      '/dashboard/admin/matches',
      { status: 'finalizado', date_from: '2026-10-01', team_id: 'eq1', tournament_id: 'viejo' },
      'nuevo'
    );
    const url = new URL(href, 'http://x');
    expect(url.pathname).toBe('/dashboard/admin/matches');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      status: 'finalizado',
      date_from: '2026-10-01',
      team_id: 'eq1',
      tournament_id: 'nuevo',
    });
  });

  it('conserva status vacío (pestaña "Todos" de estado) pero omite otros filtros vacíos', () => {
    const href = buildTournamentTabHref('/p', { status: '', date_from: '', date_to: undefined }, 't1');
    expect(href).toBe('/p?status=&tournament_id=t1');
  });
});

describe('isBaseMatchFilterActive', () => {
  const base = { statusParam: undefined, dateFrom: undefined, dateTo: undefined, tournamentParam: undefined, defaultTournamentId: 't1' };

  it('no hay filtro activo con los valores por defecto', () => {
    expect(isBaseMatchFilterActive(base)).toBe(false);
    expect(isBaseMatchFilterActive({ ...base, statusParam: 'active', tournamentParam: 't1' })).toBe(false);
  });

  it.each([
    ['estado distinto', { statusParam: 'finalizado' }],
    ['fecha desde', { dateFrom: '2026-10-01' }],
    ['fecha hasta', { dateTo: '2026-10-31' }],
    ['otro torneo', { tournamentParam: 't2' }],
    ['"Todos" los torneos', { tournamentParam: '' }],
  ])('detecta filtro activo: %s', (_label, override) => {
    expect(isBaseMatchFilterActive({ ...base, ...override })).toBe(true);
  });
});

describe('estado del partido', () => {
  it('tiene etiqueta en español para los tres estados', () => {
    expect(MATCH_STATUS_LABELS).toEqual({ programado: 'Programado', en_vivo: 'En vivo', finalizado: 'Finalizado' });
  });

  it('usa rojo para en vivo, gris para programado y verde para el resto', () => {
    expect(matchStatusBadgeClass('en_vivo')).toContain('bg-red-100');
    expect(matchStatusBadgeClass('programado')).toContain('bg-neutral-200');
    expect(matchStatusBadgeClass('finalizado')).toContain('bg-green-100');
  });
});

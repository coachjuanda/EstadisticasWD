import { describe, expect, it } from 'vitest';
import { currentSeason, isSeason, matchSeason, resolveSeason, seasonLabel, seasonOf, seasonOptions } from './seasons';

describe('seasons', () => {
  it('asigna semestre por fecha', () => {
    expect(seasonOf('2026-01-01')).toBe('2026-1');
    expect(seasonOf('2026-06-30')).toBe('2026-1');
    expect(seasonOf('2026-07-01')).toBe('2026-2');
    expect(seasonOf('2026-12-31')).toBe('2026-2');
  });

  it('usa la hora de Colombia para timestamps', () => {
    // 1 de julio 03:00 UTC = 30 de junio 22:00 en Bogotá
    expect(seasonOf('2026-07-01T03:00:00+00:00')).toBe('2026-1');
    // 1 de enero 04:59 UTC = 31 de diciembre 23:59 en Bogotá
    expect(seasonOf('2027-01-01T04:59:00Z')).toBe('2026-2');
    expect(seasonOf('2027-01-01T05:00:00Z')).toBe('2027-1');
  });

  it('temporada actual', () => {
    expect(currentSeason(new Date('2026-12-10T12:00:00Z'))).toBe('2026-2');
  });

  it('valida y resuelve el parámetro de la URL', () => {
    const now = new Date('2026-12-10T12:00:00Z');
    expect(isSeason('2026-1')).toBe(true);
    expect(isSeason('2026-3')).toBe(false);
    expect(resolveSeason('2025-2', { now })).toBe('2025-2');
    expect(resolveSeason(undefined, { now })).toBe('2026-2');
    expect(resolveSeason('basura', { now })).toBe('2026-2');
    expect(resolveSeason('todas', { now })).toBe('2026-2');
    expect(resolveSeason('todas', { allowAll: true, now })).toBeNull();
  });

  it('opciones: incluye la actual, sin repetidas, recientes primero', () => {
    const now = new Date('2026-12-10T12:00:00Z');
    expect(seasonOptions(['2025-2', '2026-1', '2025-2', 'x'], now)).toEqual(['2026-2', '2026-1', '2025-2']);
  });

  it('partido: manda la fecha de inicio del torneo', () => {
    expect(matchSeason({ scheduled_at: '2026-07-15T15:00:00Z', tournamentStart: '2026-05-01' })).toBe('2026-1');
    expect(matchSeason({ scheduled_at: '2026-07-15T15:00:00Z', tournamentStart: null })).toBe('2026-2');
    expect(matchSeason({})).toBeNull();
  });

  it('etiqueta', () => {
    expect(seasonLabel('2026-1')).toBe('2026-1 (ene–jun)');
    expect(seasonLabel('2026-2')).toBe('2026-2 (jul–dic)');
  });
});

import { describe, expect, it } from 'vitest';
import { computeDueStatus, dueStatusRank } from './dueStatus';

// "Hoy" fijo a mediodía hora local para que el test no dependa del día en
// que se corra (vitest.config.mts fija TZ = America/Bogota).
const today = new Date(2026, 11, 1, 12, 0, 0); // 1 dic 2026

describe('computeDueStatus sin fecha límite del club (vence 2 meses después de la última evaluación)', () => {
  it('rojo si el deportista nunca ha sido evaluado', () => {
    expect(computeDueStatus(null, null, today)).toBe('red');
  });

  it('verde con más de 10 días de margen', () => {
    // 2026-10-15 + 2 meses = 2026-12-15 -> faltan 14 días.
    expect(computeDueStatus('2026-10-15', null, today)).toBe('green');
  });

  it('amarillo con 10 días o menos de margen', () => {
    // 2026-10-11 + 2 meses = 2026-12-11 -> faltan 10 días (límite incluido).
    expect(computeDueStatus('2026-10-11', null, today)).toBe('yellow');
    // 2026-10-01 + 2 meses = 2026-12-01 -> vence hoy: todavía amarillo.
    expect(computeDueStatus('2026-10-01', null, today)).toBe('yellow');
  });

  it('rojo cuando ya pasó la fecha', () => {
    // 2026-09-30 + 2 meses = 2026-11-30 -> venció ayer.
    expect(computeDueStatus('2026-09-30', null, today)).toBe('red');
  });

  it('usa meses calendario, no una cantidad fija de días', () => {
    // 2026-10-12 + 2 meses = 2026-12-12 (61 días): faltan 11 días -> verde.
    // Con "60 días fijos" daría 2026-12-11 y saldría amarillo.
    expect(computeDueStatus('2026-10-12', null, today)).toBe('green');
  });
});

describe('computeDueStatus con fecha límite fijada por el admin', () => {
  it('la fecha del club manda sobre la última evaluación de cada quien', () => {
    // Evaluado ayer, pero el club fijó el 5 de diciembre: faltan 4 días.
    expect(computeDueStatus('2026-11-30', '2026-12-05', today)).toBe('yellow');
  });

  it('aplica aunque el deportista nunca haya sido evaluado', () => {
    expect(computeDueStatus(null, '2027-01-31', today)).toBe('green');
    expect(computeDueStatus(null, '2026-11-15', today)).toBe('red');
  });
});

describe('dueStatusRank', () => {
  it('ordena rojo, amarillo, verde', () => {
    const statuses = ['green', 'red', 'yellow'] as const;
    expect([...statuses].sort((a, b) => dueStatusRank(a) - dueStatusRank(b))).toEqual(['red', 'yellow', 'green']);
  });
});

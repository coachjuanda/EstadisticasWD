import { describe, expect, it } from 'vitest';
import { buildUsageRows, summarizeUsage, usageStatus } from './usage';

const now = new Date('2026-12-14T12:00:00Z');
const person = (id: string, fullName: string, mustChangePassword = false) => ({
  id,
  fullName,
  roles: ['deportista'],
  mustChangePassword,
});

describe('usageStatus', () => {
  it('clasifica por días desde la última actividad', () => {
    expect(usageStatus(null, now)).toBe('nunca');
    expect(usageStatus('2026-12-10T12:00:00Z', now)).toBe('activo');
    expect(usageStatus('2026-11-20T12:00:00Z', now)).toBe('reciente');
    expect(usageStatus('2026-10-01T12:00:00Z', now)).toBe('inactivo');
  });
});

describe('buildUsageRows', () => {
  it('cuenta la actividad y usa la fecha más reciente entre ingreso y registros', () => {
    const rows = buildUsageRows({
      people: [person('a', 'Ana'), person('b', 'Beto'), person('c', 'Carla', true), person('d', 'Abel', true)],
      lastSignIns: new Map([
        ['a', '2026-09-01T00:00:00Z'],
        ['b', '2026-12-01T00:00:00Z'],
      ]),
      activities: [
        { personId: 'a', kind: 'evaluation', at: '2026-12-13T00:00:00Z' },
        { personId: 'a', kind: 'training', at: '2026-11-01T00:00:00Z' },
        { personId: 'b', kind: 'survey', at: null },
        { personId: 'zzz', kind: 'survey', at: '2026-12-13T00:00:00Z' },
      ],
      statsByPerson: new Map([['b', 40]]),
      now,
    });

    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'd', 'c']);
    expect(rows[0]).toMatchObject({ evaluations: 1, trainings: 1, surveys: 0, status: 'activo', lastActivityAt: '2026-12-13T00:00:00Z' });
    expect(rows[1]).toMatchObject({ surveys: 1, stats: 40, status: 'reciente', lastActivityAt: '2026-12-01T00:00:00Z' });
    expect(rows[3]).toMatchObject({ status: 'nunca', lastActivityAt: null });

    expect(summarizeUsage(rows)).toEqual({ total: 4, activo: 1, ultimoMes: 2, algunaVez: 2, nunca: 2, sinCambiarClave: 2 });
  });
});

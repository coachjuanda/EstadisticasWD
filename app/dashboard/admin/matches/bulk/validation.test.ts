import { describe, expect, it } from 'vitest';
import { parseCsv } from '@/lib/csv';
import { parseCsvRows, validateRows, type BulkMatchContext, type BulkMatchRowInput } from './validation';

// Igual que arma el contexto bulk/actions.ts: nombres en minúsculas.
const context: BulkMatchContext = {
  tournamentsByName: new Map([['liga fedehockey 2026-2', 'tor-liga']]),
  teamsByName: new Map([
    ['wild dogs u10', 'eq-u10'],
    ['wild dogs u8', 'eq-u8'],
  ]),
  scorekeepersByName: new Map([['carlos ruiz', 'sk-carlos']]),
  rosterPairs: new Set(['eq-u10:tor-liga']),
};

const row = (over: Partial<BulkMatchRowInput> = {}): BulkMatchRowInput => ({
  torneo: 'Liga Fedehockey 2026-2',
  equipo_local: 'Wild Dogs U10',
  rival: 'Rabbits',
  fecha_hora: '2026-12-06 09:30',
  cancha_ubicacion: 'Patinódromo',
  scorekeeper: '',
  ...over,
});

describe('carga masiva de partidos: validateRows', () => {
  it('acepta una fila correcta y resuelve los IDs sin importar mayúsculas', () => {
    const [r] = validateRows([row({ torneo: 'LIGA FEDEHOCKEY 2026-2', equipo_local: 'wild dogs u10', scorekeeper: 'Carlos Ruiz' })], context);
    expect(r).toMatchObject({
      valid: true,
      errors: [],
      tournament_id: 'tor-liga',
      home_team_id: 'eq-u10',
      scorekeeper_id: 'sk-carlos',
      scheduled_at: '2026-12-06T09:30',
    });
  });

  it('acepta la fecha con "T" (formato del formulario manual)', () => {
    expect(validateRows([row({ fecha_hora: '2026-12-06T09:30' })], context)[0].scheduled_at).toBe('2026-12-06T09:30');
  });

  it('el scorekeeper es opcional', () => {
    expect(validateRows([row({ scorekeeper: '' })], context)[0]).toMatchObject({ valid: true, scorekeeper_id: null });
  });

  it('reporta todos los obligatorios que faltan', () => {
    const [r] = validateRows([row({ torneo: '', equipo_local: '', rival: '', fecha_hora: '' })], context);
    expect(r.errors).toEqual(['Falta el torneo.', 'Falta el equipo local.', 'Falta el rival.', 'Falta la fecha y hora.']);
  });

  it('rechaza torneo, equipo y scorekeeper inexistentes', () => {
    const [r] = validateRows([row({ torneo: 'Copa X', equipo_local: 'Otro equipo', scorekeeper: 'Nadie' })], context);
    expect(r.errors).toEqual([
      'Torneo inexistente: "Copa X".',
      'Equipo local inexistente: "Otro equipo".',
      'Scorekeeper inexistente: "Nadie".',
    ]);
  });

  it('rechaza un equipo sin nómina cargada en ese torneo', () => {
    const [r] = validateRows([row({ equipo_local: 'Wild Dogs U8' })], context);
    expect(r.errors).toEqual(['"Wild Dogs U8" no tiene nómina cargada en el torneo "Liga Fedehockey 2026-2".']);
  });

  it.each(['06/12/2026 09:30', '2026-12-06', '2026-12-06 9:30', '2026-12-06 09:30:00'])('rechaza fecha con formato inválido: %s', (fecha) => {
    const [r] = validateRows([row({ fecha_hora: fecha })], context);
    expect(r.errors).toEqual(['Fecha/hora con formato inválido (usa AAAA-MM-DD HH:MM).']);
    expect(r.scheduled_at).toBeNull();
  });
});

describe('carga masiva de partidos: parseCsvRows', () => {
  it('lee las columnas obligatorias y las opcionales', () => {
    const csv = 'torneo,equipo_local,rival,fecha_hora,cancha_ubicacion,scorekeeper\nLiga,U10,Rabbits,2026-12-06 09:30,"Cancha 1, norte",Carlos';
    expect(parseCsvRows(csv, parseCsv)).toEqual([
      { torneo: 'Liga', equipo_local: 'U10', rival: 'Rabbits', fecha_hora: '2026-12-06 09:30', cancha_ubicacion: 'Cancha 1, norte', scorekeeper: 'Carlos' },
    ]);
  });

  it('sin columnas opcionales deja esos campos vacíos', () => {
    expect(parseCsvRows('torneo,equipo_local,rival,fecha_hora\nLiga,U10,Rabbits,2026-12-06 09:30', parseCsv)).toEqual([
      { torneo: 'Liga', equipo_local: 'U10', rival: 'Rabbits', fecha_hora: '2026-12-06 09:30', cancha_ubicacion: '', scorekeeper: '' },
    ]);
  });

  it('avisa qué columnas obligatorias faltan y si el archivo está vacío', () => {
    expect(parseCsvRows('torneo,rival\nLiga,Rabbits', parseCsv)).toEqual({
      columnError: 'Faltan columnas obligatorias en el CSV: equipo_local, fecha_hora.',
    });
    expect(parseCsvRows('', parseCsv)).toEqual({ columnError: 'El archivo está vacío.' });
  });
});

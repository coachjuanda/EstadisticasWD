import { describe, expect, it } from 'vitest';
import { buildRadarData, shortBlockLabel } from './radar';

describe('shortBlockLabel', () => {
  it.each([
    ['Técnica – Patín', 'Patín'],
    ['Técnica – Control de puck', 'Control de puck'],
    ['Táctica – Hockey Sense – Ofensivo', 'HS Ofensivo'],
    ['Táctica - Hockey Sense - Defensivo', 'HS Defensivo'],
    ['Atajadas', 'Atajadas'], // bloques cortos de portero quedan igual
    ['Posicionamiento', 'Posicionamiento'],
    ['Manejo de rebotes', 'Rebotes'],
    ['Salida de arco', 'Salida'],
    ['Juego con el stick', 'Stick'],
    ['Comunicación con la defensa', 'Comunicación'],
  ])('%s -> %s', (label, expected) => {
    expect(shortBlockLabel(label)).toBe(expected);
  });
});

describe('buildRadarData', () => {
  it('un punto por bloque con promedio, redondeado a 2 decimales; omite bloques sin puntaje', () => {
    expect(
      buildRadarData([
        { label: 'Técnica – Patín', average: 3.2857142857 },
        { label: 'Técnica – Velocidad', average: null },
        { label: 'Táctica – Hockey Sense – Ofensivo', average: 2.5 },
      ])
    ).toEqual([
      { axis: 'Patín', fullLabel: 'Técnica – Patín', value: 3.29 },
      { axis: 'HS Ofensivo', fullLabel: 'Táctica – Hockey Sense – Ofensivo', value: 2.5 },
    ]);
  });
});

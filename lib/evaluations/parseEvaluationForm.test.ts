import { describe, expect, it } from 'vitest';
import { parseEvaluationForm } from './parseEvaluationForm';

const form = (fields: Record<string, string>) => Object.entries(fields) as [string, string][];

describe('parseEvaluationForm', () => {
  it('lee puntajes y observaciones por bloque', () => {
    const parsed = parseEvaluationForm(form({ score_item1: '4', score_item2: '1', block_notes_b1: 'Buen balance', athlete_id: 'x' }));
    expect(parsed.scores).toEqual([
      { item_id: 'item1', score: 4 },
      { item_id: 'item2', score: 1 },
    ]);
    expect(parsed.blockNotes).toEqual([{ block_id: 'b1', notes: 'Buen balance' }]);
  });

  it('un solo DOFA de jugador de campo: cuadrante hasta el primer "_", la sub-área puede tener "_"', () => {
    const parsed = parseEvaluationForm(
      form({ dofa_fortalezas_general: 'Patinaje', dofa_debilidades_trabajo_equipo: 'Pasa poco', dofa_oportunidades_comunicacion: '' })
    );
    expect(parsed.dofa).toEqual([
      { quadrant: 'fortalezas', subarea: 'general', notes: 'Patinaje' },
      { quadrant: 'debilidades', subarea: 'trabajo_equipo', notes: 'Pasa poco' },
      { quadrant: 'oportunidades', subarea: 'comunicacion', notes: '' },
    ]);
    expect(parsed.goalieDofa).toEqual([]);
  });

  it('DOFA de portero: "dofa_portero_" no se confunde con el DOFA de campo', () => {
    const parsed = parseEvaluationForm(form({ dofa_portero_oportunidades_mejora: 'Rebotes', dofa_portero_metas: 'Mariposa' }));
    expect(parsed.goalieDofa).toEqual([
      { item: 'oportunidades_mejora', notes: 'Rebotes' },
      { item: 'metas', notes: 'Mariposa' },
    ]);
    expect(parsed.dofa).toEqual([]);
  });

  it('ignora nombres de DOFA mal formados', () => {
    const parsed = parseEvaluationForm(form({ dofa_fortalezas: 'x', dofa__general: 'x', dofa_fortalezas_: 'x', dofa_portero_: 'x' }));
    expect([parsed.dofa, parsed.goalieDofa]).toEqual([[], []]);
  });
});

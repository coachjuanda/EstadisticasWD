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

  it('DOFA: un campo por ítem, el ítem puede tener "_"', () => {
    const parsed = parseEvaluationForm(form({ dofa_oportunidades_mejora: 'Rebotes', dofa_metas: 'Mariposa', dofa_fortalezas: '' }));
    expect(parsed.dofa).toEqual([
      { item: 'oportunidades_mejora', notes: 'Rebotes' },
      { item: 'metas', notes: 'Mariposa' },
      { item: 'fortalezas', notes: '' },
    ]);
  });

  it('ignora un nombre de DOFA vacío', () => {
    expect(parseEvaluationForm(form({ dofa_: 'x' })).dofa).toEqual([]);
  });
});

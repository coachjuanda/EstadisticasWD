// El atributo name de cada campo del formulario de evaluación codifica a qué
// pertenece -- así el form no necesita mandar la lista de bloques/ítems:
//   score_<item_id>          puntaje 1-5 de un ítem
//   block_notes_<block_id>   observaciones del bloque
//   dofa_<ítem>              DOFA (4 campos de texto, igual para todos)

export type ParsedEvaluationForm = {
  scores: { item_id: string; score: number }[];
  blockNotes: { block_id: string; notes: string }[];
  dofa: { item: string; notes: string }[];
};

export function parseEvaluationForm(entries: Iterable<[string, FormDataEntryValue]>): ParsedEvaluationForm {
  const parsed: ParsedEvaluationForm = { scores: [], blockNotes: [], dofa: [] };

  for (const [key, rawValue] of entries) {
    const value = String(rawValue);
    if (key.startsWith('score_')) {
      parsed.scores.push({ item_id: key.slice('score_'.length), score: Number(value) });
    } else if (key.startsWith('block_notes_')) {
      parsed.blockNotes.push({ block_id: key.slice('block_notes_'.length), notes: value });
    } else if (key.startsWith('dofa_')) {
      const item = key.slice('dofa_'.length);
      if (item) parsed.dofa.push({ item, notes: value });
    }
  }

  return parsed;
}

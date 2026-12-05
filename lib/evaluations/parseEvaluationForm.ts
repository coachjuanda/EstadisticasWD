// El atributo name de cada campo del formulario de evaluación codifica a qué
// pertenece -- así el form no necesita mandar la lista de bloques/ítems:
//   score_<item_id>               puntaje 1-5 de un ítem
//   block_notes_<block_id>        observaciones del bloque
//   dofa_portero_<item>           DOFA de portero (4 ítems de texto)
//   dofa_<cuadrante>_<sub-área>   DOFA de jugador de campo
// Un solo DOFA por evaluación (ya no uno por deporte). "dofa_portero_" se
// revisa antes que "dofa_" porque también empieza por ese texto. Los
// cuadrantes no tienen guion bajo y las sub-áreas sí (trabajo_equipo), así
// que el cuadrante es lo que va hasta el primer "_".

export type ParsedEvaluationForm = {
  scores: { item_id: string; score: number }[];
  blockNotes: { block_id: string; notes: string }[];
  dofa: { quadrant: string; subarea: string; notes: string }[];
  goalieDofa: { item: string; notes: string }[];
};

export function parseEvaluationForm(entries: Iterable<[string, FormDataEntryValue]>): ParsedEvaluationForm {
  const parsed: ParsedEvaluationForm = { scores: [], blockNotes: [], dofa: [], goalieDofa: [] };

  for (const [key, rawValue] of entries) {
    const value = String(rawValue);
    if (key.startsWith('score_')) {
      parsed.scores.push({ item_id: key.slice('score_'.length), score: Number(value) });
    } else if (key.startsWith('block_notes_')) {
      parsed.blockNotes.push({ block_id: key.slice('block_notes_'.length), notes: value });
    } else if (key.startsWith('dofa_portero_')) {
      const item = key.slice('dofa_portero_'.length);
      if (item) parsed.goalieDofa.push({ item, notes: value });
    } else if (key.startsWith('dofa_')) {
      const rest = key.slice('dofa_'.length);
      const idx = rest.indexOf('_');
      if (idx <= 0 || idx === rest.length - 1) continue;
      parsed.dofa.push({ quadrant: rest.slice(0, idx), subarea: rest.slice(idx + 1), notes: value });
    }
  }

  return parsed;
}

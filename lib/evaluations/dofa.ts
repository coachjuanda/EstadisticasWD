// DOFA de la evaluación: los mismos 4 campos de texto para porteros y
// jugadores de campo (se guardan en evaluation_goalie_dofa, que pese al
// nombre ya es la tabla del DOFA de todos). Para jugadores de campo el
// título recuerda las áreas a tener en cuenta al escribir.
//
// Antes los jugadores de campo tenían 4 cuadrantes × 6 áreas (24 campos, en
// evaluation_dofa). Esa tabla ya no se usa; sus textos se pasaron a estos 4
// campos y las filas viejas se dejaron guardadas.
export const DOFA_ITEMS: { key: string; label: string }[] = [
  { key: 'oportunidades_mejora', label: 'Oportunidades de mejora' },
  { key: 'fortalezas', label: 'Fortalezas' },
  { key: 'aprendizajes', label: 'Aprendizajes' },
  { key: 'metas', label: 'Metas' },
];

export function dofaTitle(isGoalie: boolean): string {
  return isGoalie ? 'DOFA' : 'DOFA (Defensivo, Ofensivo, General, Trabajo en equipo, Comunicación y Autoconfianza)';
}

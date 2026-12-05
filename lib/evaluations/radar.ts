// Datos para la gráfica de radar del reporte de evaluación: un eje por
// bloque (variable) con su promedio 1-5. Los nombres de bloque son largos
// ("Táctica – Hockey Sense – Ofensivo") y no caben alrededor del radar, así
// que el eje usa la última parte; si hay dos bloques de Hockey Sense se
// distinguen con el prefijo "HS". Los bloques de portero no tienen " – " y
// algunos son largos ("Comunicación con la defensa"): usan un nombre corto
// fijo. El nombre completo sigue en el tooltip.

export type RadarBlock = { label: string; average: number | null };
export type RadarPoint = { axis: string; fullLabel: string; value: number };

const GOALIE_SHORT_LABELS: Record<string, string> = {
  'manejo de rebotes': 'Rebotes',
  'salida de arco': 'Salida',
  'juego con el stick': 'Stick',
  'comunicación con la defensa': 'Comunicación',
};

export function shortBlockLabel(label: string): string {
  const goalie = GOALIE_SHORT_LABELS[label.trim().toLowerCase()];
  if (goalie) return goalie;
  const parts = label.split(/\s+[–-]\s+/).map((p) => p.trim()).filter(Boolean);
  const last = parts[parts.length - 1] ?? label;
  return /hockey sense/i.test(label) ? `HS ${last}` : last;
}

export function buildRadarData(blocks: RadarBlock[]): RadarPoint[] {
  return blocks
    .filter((b): b is { label: string; average: number } => b.average !== null)
    .map((b) => ({ axis: shortBlockLabel(b.label), fullLabel: b.label, value: Math.round(b.average * 100) / 100 }));
}

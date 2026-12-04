// Datos para la gráfica de radar del reporte de evaluación: un eje por
// bloque (variable) con su promedio 1-5. Los nombres de bloque son largos
// ("Táctica – Hockey Sense – Ofensivo") y no caben alrededor del radar, así
// que el eje usa la última parte; si hay dos bloques de Hockey Sense se
// distinguen con el prefijo "HS".

export type RadarBlock = { label: string; average: number | null };
export type RadarPoint = { axis: string; fullLabel: string; value: number };

export function shortBlockLabel(label: string): string {
  const parts = label.split(/\s+[–-]\s+/).map((p) => p.trim()).filter(Boolean);
  const last = parts[parts.length - 1] ?? label;
  return /hockey sense/i.test(label) ? `HS ${last}` : last;
}

export function buildRadarData(blocks: RadarBlock[]): RadarPoint[] {
  return blocks
    .filter((b): b is { label: string; average: number } => b.average !== null)
    .map((b) => ({ axis: shortBlockLabel(b.label), fullLabel: b.label, value: Math.round(b.average * 100) / 100 }));
}

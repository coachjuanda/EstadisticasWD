'use client';

import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { RadarPoint } from '@/lib/evaluations/radar';
import { SCALE_MEANINGS, SCALE_VALUES } from '@/lib/evaluations/scale';

const BRAND_BLUE = '#1840f0';

function RadarTooltip({ active, payload }: { active?: boolean; payload?: { payload?: RadarPoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-neutral-500">{point.fullLabel}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-neutral-900">Promedio: {point.value.toFixed(1)}</p>
    </div>
  );
}

// Radar de promedios por variable (escala 1-5), como el del informe de
// referencia del club. Necesita al menos 3 ejes para tener forma de radar.
export function EvaluationRadar({ data }: { data: RadarPoint[] }) {
  if (data.length < 3) return null;

  return (
    <section className="mt-6 rounded-xl border border-neutral-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-neutral-700">Resumen por variable</h2>
      <p className="text-xs text-neutral-500">Promedio de cada variable en escala de 1 a 5.</p>
      <div className="mt-2 h-64 w-full sm:h-96">
        <ResponsiveContainer width="100%" height="100%">
          {/* Margen lateral amplio: las etiquetas de los ejes izquierdo y
              derecho ("Control de puck", "HS Ofensivo") se cortaban en celular. */}
          <RadarChart data={data} outerRadius="65%" margin={{ top: 8, right: 56, bottom: 8, left: 56 }}>
            <PolarGrid stroke="#e5e5e5" />
            <PolarAngleAxis dataKey="axis" tick={{ fill: '#404040', fontSize: 11 }} />
            <PolarRadiusAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} angle={90} tick={{ fill: '#a3a3a3', fontSize: 10 }} axisLine={false} />
            <Radar dataKey="value" name="Promedio" stroke={BRAND_BLUE} strokeWidth={2} fill={BRAND_BLUE} fillOpacity={0.2} dot={{ r: 3, fill: BRAND_BLUE }} isAnimationActive={false} />
            <Tooltip content={<RadarTooltip />} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 border-t border-neutral-100 pt-3">
        <h3 className="text-xs font-semibold text-neutral-600">¿Qué significa cada número?</h3>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-5">
          {SCALE_VALUES.map((n) => (
            <li key={n} className="flex items-center gap-2 text-xs text-neutral-600 sm:flex-col sm:items-start sm:gap-1">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 font-semibold tabular-nums text-brand-blue">
                {n}
              </span>
              <span>{SCALE_MEANINGS[n]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

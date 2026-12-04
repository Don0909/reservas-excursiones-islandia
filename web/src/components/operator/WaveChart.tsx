import { useId } from "react";
import { dayLabel } from "../../lib/occupancy";
import type { BoatTourStatus } from "../../lib/sea";

export interface WavePoint {
  date: string;
  waveHeightM: number;
}

const WIDTH = 960;
const HEIGHT = 250;
const LEFT = 36;
const RIGHT = 28;
const TOP = 18;
const BOTTOM = 30;

const metres = (value: number) => `${value.toFixed(1)} m`;

// Gráfico SVG hecho a mano: oleaje diario y una línea discontinua por cada límite de barco.
export function WaveChart({ points, tours }: { points: WavePoint[]; tours: BoatTourStatus[] }) {
  const titleId = useId();
  const descId = useId();
  if (points.length === 0) return null;

  const highest = points.reduce((max, p) => (p.waveHeightM > max.waveHeightM ? p : max));
  const lowest = Math.min(...points.map((p) => p.waveHeightM));
  const limits = tours.map((t) => t.maxWaveHeightM);
  const yMax = Math.max(4, Math.ceil(Math.max(highest.waveHeightM, ...limits) + 0.5));
  const plotWidth = WIDTH - LEFT - RIGHT;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const x = (i: number) =>
    LEFT + (points.length === 1 ? plotWidth / 2 : (i * plotWidth) / (points.length - 1));
  const y = (m: number) => TOP + plotHeight - (m / yMax) * plotHeight;
  const ticks = Array.from({ length: yMax + 1 }, (_, i) => i);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.waveHeightM)}`).join(" ");
  const peak = points.indexOf(highest);
  const highestDay = dayLabel(highest.date);

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-labelledby={`${titleId} ${descId}`}
      className="h-auto w-full"
    >
      <title id={titleId}>Wave height forecast</title>
      <desc id={descId}>
        {`Daily wave height between ${metres(lowest)} and ${metres(highest.waveHeightM)}, highest on ${highestDay.weekday} ${highestDay.day}. `}
        {tours.map((t) => `${t.title} limit: ${metres(t.maxWaveHeightM)}.`).join(" ")}
      </desc>

      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-line" />
          <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" className="fill-muted text-[11px]">
            {tick} m
          </text>
        </g>
      ))}

      {points.map((p, i) => (
        <text
          key={p.date}
          x={x(i)}
          y={HEIGHT - 10}
          textAnchor="middle"
          className="fill-muted text-[11px]"
        >
          {dayLabel(p.date).day}
        </text>
      ))}

      {tours.map((tour) => (
        <g key={tour.slug}>
          <line
            x1={LEFT}
            x2={WIDTH - RIGHT}
            y1={y(tour.maxWaveHeightM)}
            y2={y(tour.maxWaveHeightM)}
            strokeDasharray="6 4"
            strokeWidth={1.5}
            className="stroke-viz-nogo"
          />
          <text
            x={LEFT + 6}
            y={y(tour.maxWaveHeightM) - 5}
            paintOrder="stroke"
            strokeWidth={4}
            className="fill-fg stroke-surface text-[11px]"
          >
            {`${tour.title} limit ${metres(tour.maxWaveHeightM)}`}
          </text>
        </g>
      ))}

      <path
        d={path}
        fill="none"
        strokeWidth={2.5}
        strokeLinejoin="round"
        className="stroke-viz-wave"
      />
      {points.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.waveHeightM)} r={3.5} className="fill-viz-wave" />
      ))}
      <text
        x={x(peak)}
        y={y(highest.waveHeightM) - 9}
        textAnchor="middle"
        paintOrder="stroke"
        strokeWidth={4}
        className="fill-ink stroke-surface text-[12px] font-semibold"
      >
        {metres(highest.waveHeightM)}
      </text>
    </svg>
  );
}

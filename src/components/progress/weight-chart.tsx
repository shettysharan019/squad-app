"use client";

import { useId, useState } from "react";
import { formatDayMonth } from "@/lib/dates";

type Point = { weekOf: string; kg: number };

/**
 * One series, so no legend: the section title names it. 2px line, 8px markers with a
 * surface ring, recessive grid, and a crosshair + tooltip that follows touch or hover.
 * The check-in list below the chart is its table view.
 */
export function WeightChart({ points }: { points: Point[] }) {
  const [active, setActive] = useState<number | null>(null);
  const titleId = useId();
  if (points.length < 2) {
    return <p className="text-sm text-ink-soft">Log your weight on two check-ins to see the trend here.</p>;
  }

  const W = 340;
  const H = 150;
  const pad = { l: 34, r: 12, t: 12, b: 24 };
  const kgs = points.map((p) => p.kg);
  const lo = Math.floor(Math.min(...kgs) - 1);
  const hi = Math.ceil(Math.max(...kgs) + 1);
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1);
  const y = (kg: number) => pad.t + ((hi - kg) * (H - pad.t - pad.b)) / (hi - lo);
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.kg)}`).join(" ");

  const first = points[0].kg;
  const last = points[points.length - 1].kg;
  const delta = last - first;

  function pick(clientX: number, rect: DOMRect) {
    const px = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setActive(best);
  }

  const a = active != null ? points[active] : null;

  return (
    <figure aria-labelledby={titleId}>
      <figcaption id={titleId} className="flex items-baseline justify-between">
        <span className="text-[34px] leading-none font-bold tabular-nums">
          {(a ?? points[points.length - 1]).kg.toFixed(1)}
          <span className="ml-1 text-base font-normal text-ink-soft">kg</span>
        </span>
        <span className="text-sm text-ink-soft tabular-nums">
          {a ? `Week of ${formatDayMonth(a.weekOf)}` : `${delta > 0 ? "+" : ""}${delta.toFixed(1)} kg since ${formatDayMonth(points[0].weekOf)}`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full touch-pan-y select-none"
        role="img"
        aria-label={`Weight from ${first} kg to ${last} kg over ${points.length} check-ins`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-soft text-[10px] tabular-nums">
              {t}
            </text>
          </g>
        ))}
        {[0, points.length - 1].map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : "end"} className="fill-ink-soft text-[10px]">
            {formatDayMonth(points[i].weekOf)}
          </text>
        ))}
        {a && active != null ? (
          <line x1={x(active)} x2={x(active)} y1={pad.t} y2={H - pad.b} className="stroke-ink-soft" strokeWidth={1} strokeDasharray="3 3" />
        ) : null}
        <path d={path} fill="none" className="stroke-brand" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle
            key={p.weekOf}
            cx={x(i)}
            cy={y(p.kg)}
            r={active === i ? 5.5 : 4}
            className="fill-brand stroke-canvas"
            strokeWidth={2}
          />
        ))}
      </svg>
    </figure>
  );
}

import { formatCompact, niceScale } from "@/lib/analytics/dashboard";

/**
 * Dependency-free charts rendered on the server (no client JavaScript). Colors come from the theme variables, so they
 * follow light/dark. Every chart has a text summary for screen readers and a "view data as a table" fallback.
 */
const W = 640,
  H = 220,
  L = 44,
  R = 12,
  T = 12,
  B = 28;
const IW = W - L - R,
  IH = H - T - B;
const BAR_LIMIT = 45;

export type ChartPoint = { label: string; value: number };

const safe = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
const labelIndexes = (n: number, max = 6) => {
  if (n <= max) return Array.from({ length: n }, (_, i) => i);
  return [
    ...new Set(
      Array.from({ length: max }, (_, i) => Math.round((i * (n - 1)) / (max - 1))),
    ),
  ];
};

export function TimeSeriesChart({
  id,
  title,
  points,
  format = formatCompact,
  unit = "",
}: {
  id: string;
  title: string;
  points: ChartPoint[];
  format?: (n: number) => string;
  unit?: string;
}) {
  const n = points.length;
  const values = points.map((p) => safe(p.value));
  const total = values.reduce((a, b) => a + b, 0);
  const peakIdx = values.indexOf(Math.max(0, ...values));
  const { max, step } = niceScale(Math.max(0, ...values));
  const y = (v: number) => T + IH - (v / max) * IH;
  const bars = n <= BAR_LIMIT;
  const slot = IW / Math.max(n, 1);
  const x = (i: number) =>
    bars ? L + (i + 0.5) * slot : n === 1 ? L + IW / 2 : L + (i * IW) / (n - 1);
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, k) => k * step);
  const line = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  const area =
    n > 0
      ? `${line} L${x(n - 1).toFixed(1)},${(T + IH).toFixed(1)} L${x(0).toFixed(1)},${(T + IH).toFixed(1)} Z`
      : "";
  const summary =
    n === 0 || total === 0
      ? `${title}: no data for this period.`
      : `${title}: ${format(total)} in total${unit}, peaking at ${format(values[peakIdx])}${unit} on ${points[peakIdx].label}.`;

  return (
    <figure className="min-w-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
        className="h-auto w-full"
      >
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>{summary}</desc>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={L}
              x2={W - R}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={L - 8}
              y={y(t) + 4}
              textAnchor="end"
              fontSize={11}
              fill="var(--muted)"
            >
              {format(t)}
            </text>
          </g>
        ))}
        {bars
          ? values.map((v, i) => (
              <rect
                key={i}
                x={x(i) - Math.min(slot * 0.7, 28) / 2}
                y={y(v)}
                width={Math.min(slot * 0.7, 28)}
                height={Math.max(v > 0 ? 1.5 : 0, T + IH - y(v))}
                rx={2}
                fill="var(--accent)"
                opacity={0.85}
              >
                <title>{`${points[i].label}: ${format(v)}${unit}`}</title>
              </rect>
            ))
          : n > 0 && (
              <>
                <path d={area} fill="var(--accent)" opacity={0.12} />
                <path
                  d={line}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                {values.map((v, i) => (
                  <circle key={i} cx={x(i)} cy={y(v)} r={6} fill="transparent">
                    <title>{`${points[i].label}: ${format(v)}${unit}`}</title>
                  </circle>
                ))}
              </>
            )}
        {labelIndexes(n).map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 8}
            textAnchor={
              n > 1 && i === 0 ? "start" : n > 1 && i === n - 1 ? "end" : "middle"
            }
            fontSize={11}
            fill="var(--muted)"
          >
            {points[i].label}
          </text>
        ))}
      </svg>
      <figcaption className="sr-only">{summary}</figcaption>
      <details className="mt-1 text-sm">
        <summary className="text-muted hover:text-accent cursor-pointer">
          View data as a table
        </summary>
        <div className="mt-2 max-h-48 overflow-auto">
          <table className="w-full text-left">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th className="py-1 pr-4 font-medium">Date</th>
                <th className="py-1 font-medium">{title}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={i}>
                  <td className="text-muted py-0.5 pr-4">{p.label}</td>
                  <td className="py-0.5">
                    {format(values[i])}
                    {unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

export type BarItem = { label: string; value: number; hint?: string };

/** Ranked horizontal bars with the exact number and share beside each label (the bar alone never carries the meaning). */
export function BarList({
  items,
  empty = "No data for this period.",
}: {
  items: BarItem[];
  empty?: string;
}) {
  if (items.length === 0) return <p className="text-muted text-sm">{empty}</p>;
  const total = items.reduce((a, b) => a + safe(b.value), 0);
  const top = Math.max(...items.map((i) => safe(i.value)), 1);
  return (
    <ul className="space-y-3">
      {items.map((it) => {
        const v = safe(it.value);
        return (
          <li key={it.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                {it.label}
                {it.hint && <span className="text-muted ml-2">{it.hint}</span>}
              </span>
              <span className="shrink-0 tabular-nums">
                {formatCompact(v)}{" "}
                <span className="text-muted">
                  · {total > 0 ? Math.round((v / total) * 100) : 0}%
                </span>
              </span>
            </div>
            <div aria-hidden className="bg-line/50 mt-1 h-2 overflow-hidden rounded-full">
              <div
                className="bg-accent h-full rounded-full"
                style={{ width: `${(v / top) * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

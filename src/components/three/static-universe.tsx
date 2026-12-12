import { layoutNodes, nodePosition, ORBITS } from "@/lib/universe";

/**
 * The still composition of the Developer Universe: orbits, a glowing core, nodes and labels, drawn as SVG with the
 * theme's CSS variables. It is the first paint, the loading state, and the permanent version for reduced motion,
 * low-power devices and no-WebGL. Purely decorative (aria-hidden) and server-renderable.
 */
export function StaticUniverse({
  labels,
  className,
}: {
  labels: string[];
  className?: string;
}) {
  const nodes = layoutNodes(Math.min(labels.length || 8, 10));
  const S = 46; // scene units to SVG units
  const pts = nodes.map((n) => {
    const p = nodePosition(n, 0);
    // Rounded: Math.sin/cos can differ in the last digit between the server's and the browser's JS engine, and an
    // un-rounded value then fails React's hydration check ("attributes didn't match").
    const r2 = (v: number) => Math.round(v * 100) / 100;
    return {
      x: r2(200 + p.x * S),
      y: r2(200 - p.y * S * 0.9 + p.z * S * 0.22),
      z: Math.round(p.z * 1000) / 1000,
      n,
    };
  });
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      aria-hidden="true"
      focusable="false"
      role="presentation"
    >
      <defs>
        <radialGradient id="uv-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.95" />
          <stop offset="55%" stopColor="var(--accent-2)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="70" fill="url(#uv-core)" />
      <circle cx="200" cy="200" r="22" fill="var(--accent)" fillOpacity="0.85" />
      {ORBITS.map((o, i) => (
        <ellipse
          key={i}
          cx="200"
          cy="200"
          rx={Math.round(o.radius * S * 100) / 100}
          ry={Math.round(o.radius * S * (0.42 + Math.abs(o.tiltX) * 0.25) * 100) / 100}
          transform={`rotate(${(o.tiltZ * 40).toFixed(1)} 200 200)`}
          fill="none"
          stroke="var(--accent-2)"
          strokeOpacity={0.28}
          strokeDasharray={i === 1 ? "3 6" : undefined}
        />
      ))}
      {pts.map(({ x, y, n }) => (
        <line
          key={`l${n.index}`}
          x1="200"
          y1="200"
          x2={x}
          y2={y}
          stroke="var(--accent)"
          strokeOpacity="0.16"
        />
      ))}
      {pts.map(({ x, y, z, n }) => (
        <g key={n.index} opacity={Math.round((0.6 + (z + 4) * 0.05) * 1000) / 1000}>
          <circle cx={x} cy={y} r="5" fill="var(--accent-2)" />
          <circle
            cx={x}
            cy={y}
            r="9"
            fill="none"
            stroke="var(--accent-2)"
            strokeOpacity="0.4"
          />
          {labels[n.index] && (
            <text
              x={x}
              y={Math.round((y - 14) * 100) / 100}
              textAnchor="middle"
              fontSize="11"
              fontFamily="var(--font-mono, monospace)"
              fill="var(--muted)"
            >
              {labels[n.index]}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

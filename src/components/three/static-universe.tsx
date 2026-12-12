import {
  depthOf,
  fibonacciSphere,
  groupCss,
  rotatePoint,
  round2,
  type GlobeSkill,
} from "@/lib/skill-globe";

const R = 118; // wire sphere radius in SVG units
const C = 200;

/**
 * The still composition of the Skill Globe: a wireframe sphere with the skills facing the viewer, drawn with the
 * theme's CSS variables. It is the first paint, the loading state and the permanent version for reduced motion,
 * low-power devices and no-WebGL. Decorative (aria-hidden) and server-renderable. Coordinates are rounded so server
 * and browser markup always match (no hydration error).
 */
export function StaticUniverse({
  skills,
  className,
}: {
  skills: GlobeSkill[];
  className?: string;
}) {
  const pts = fibonacciSphere(skills.length).map((p, i) => ({
    s: skills[i],
    p: rotatePoint(p, 0.9),
  }));
  const front = pts.filter((x) => x.p.z > -0.15).sort((a, b) => a.p.z - b.p.z);
  const lats = [-0.6, -0.25, 0.25, 0.6, 0];
  const merids = [0.35, 0.7, 1.05, 1.4];
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      aria-hidden="true"
      focusable="false"
      role="presentation"
    >
      <defs>
        <radialGradient id="uv-glow" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="var(--accent)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="uv-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={round2(R * 1.35)} fill="url(#uv-glow)" />
      <circle cx={C} cy={C} r="46" fill="url(#uv-core)" />
      <g fill="none" stroke="var(--accent-2)" strokeOpacity="0.28">
        <circle cx={C} cy={C} r={R} strokeOpacity="0.5" />
        {lats.map((y) => {
          const rx = round2(Math.sqrt(1 - y * y) * R);
          return (
            <ellipse key={y} cx={C} cy={round2(C - y * R * 0.97)} rx={rx} ry={round2(rx * 0.22)} />
          );
        })}
        {merids.map((a) => (
          <ellipse key={a} cx={C} cy={C} rx={round2(Math.abs(Math.cos(a)) * R)} ry={R} />
        ))}
      </g>
      {front.map(({ s, p }) => {
        const x = round2(C + p.x * R * 1.18);
        const y = round2(C - p.y * R * 1.18);
        const d = depthOf(p.z);
        return (
          <g key={s.name} opacity={round2(0.35 + 0.65 * d)}>
            <circle cx={x} cy={y} r={round2(2 + 2 * d)} fill={groupCss(s.group)} />
            <text
              x={x}
              y={round2(y - 8)}
              textAnchor="middle"
              fontSize={round2(9 + 2 * d)}
              fontFamily="var(--font-mono, monospace)"
              fill={groupCss(s.group)}
            >
              {s.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

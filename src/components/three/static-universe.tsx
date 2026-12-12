import {
  isoProject,
  layerTargetY,
  slotOf,
  SLAB,
  type StackLayerInput,
} from "@/lib/stack-layers";

const S = 44; // scene units to SVG units
const pt = (x: number, y: number, z: number) => isoProject(x, y, z, S);
const poly = (pts: { x: number; y: number }[]) => pts.map((p) => `${p.x},${p.y}`).join(" ");

/**
 * The still composition of the Stack Layers scene: glass layers with their skills, drawn as SVG with the theme's CSS
 * variables. It is the first paint, the loading state, and the permanent version for reduced motion, low-power
 * devices and no-WebGL. Purely decorative (aria-hidden) and server-renderable. Coordinates are rounded so server
 * and browser markup always match (no hydration error).
 */
export function StaticUniverse({
  layers,
  className,
}: {
  layers: StackLayerInput[];
  className?: string;
}) {
  const n = layers.length;
  const hw = SLAB.w / 2;
  const hd = SLAB.d / 2;
  // bottom layer first, so upper layers paint over lower ones
  const order = layers.map((_, i) => i).reverse();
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
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="200" cy="318" rx="150" ry="46" fill="url(#uv-glow)" />
      {order.map((i) => {
        const l = layers[i];
        const y = layerTargetY(i, n);
        const top = [pt(-hw, y, -hd), pt(hw, y, -hd), pt(hw, y, hd), pt(-hw, y, hd)];
        const low = [pt(-hw, y - SLAB.h, hd), pt(hw, y - SLAB.h, hd), pt(hw, y - SLAB.h, -hd)];
        const edge = poly(top);
        return (
          <g key={`${i}-${l.title}`}>
            <polygon
              points={poly([top[3], top[2], low[1], low[0]])}
              fill="var(--accent-2)"
              fillOpacity="0.1"
              stroke="var(--accent-2)"
              strokeOpacity="0.4"
            />
            <polygon
              points={poly([top[2], top[1], low[2], low[1]])}
              fill="var(--accent-2)"
              fillOpacity="0.16"
              stroke="var(--accent-2)"
              strokeOpacity="0.4"
            />
            <polygon
              points={edge}
              fill="var(--accent-2)"
              fillOpacity="0.12"
              stroke="var(--accent)"
              strokeOpacity="0.6"
            />
            {l.skills.map((s, k) => {
              const p = slotOf(k, l.skills.length);
              const c = [
                pt(p.x - 0.3, y, p.z - 0.3),
                pt(p.x + 0.3, y, p.z - 0.3),
                pt(p.x + 0.3, y, p.z + 0.3),
                pt(p.x - 0.3, y, p.z + 0.3),
              ];
              const lab = pt(p.x, y + 0.45, p.z);
              return (
                <g key={s}>
                  <polygon
                    points={poly(c)}
                    fill="var(--accent)"
                    fillOpacity="0.3"
                    stroke="var(--accent)"
                    strokeOpacity="0.8"
                  />
                  <text
                    x={lab.x}
                    y={lab.y}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="var(--font-mono, monospace)"
                    fill="var(--fg)"
                    fillOpacity="0.85"
                  >
                    {s}
                  </text>
                </g>
              );
            })}
            <text
              x={pt(-hw, y, hd).x - 6}
              y={pt(-hw, y, hd).y + 4}
              textAnchor="end"
              fontSize="10"
              fontFamily="var(--font-mono, monospace)"
              fill="var(--accent)"
            >
              {l.title}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

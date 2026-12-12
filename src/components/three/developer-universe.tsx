"use client";

/*
 * This file is imperative three.js driven from R3F's frame loop (mutating meshes, materials and buffers every frame),
 * which is exactly what React Compiler's render-purity rules forbid in ordinary components. The per-frame work lives in
 * useFrame callbacks and effects, never in render output, so those rules are switched off for this file only.
 */
/* eslint-disable react-hooks/immutability, react-hooks/refs */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { QUALITY, scrollProgress, type Quality } from "@/lib/universe";
import {
  BASE_YAW,
  layerTargetY,
  SLAB,
  slotOf,
  stackPose,
  type StackLayerInput,
} from "@/lib/stack-layers";

type Palette = { accent: THREE.Color; accent2: THREE.Color; fg: THREE.Color };
type LabelDef = { kind: "title" | "skill"; layer: number; slot: number; text: string };
type Shared = {
  pointer: { x: number; y: number }; // -1..1 over the page
  scroll: number; // 0..1
  labelEls: (HTMLSpanElement | null)[]; // DOM labels, positioned from the frame loop
};

function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) => {
    try {
      return new THREE.Color(cs.getPropertyValue(name).trim() || fallback);
    } catch {
      return new THREE.Color(fallback);
    }
  };
  return {
    accent: get("--accent", "#00e5a0"),
    accent2: get("--accent-2", "#7dd3fc"),
    fg: get("--fg", "#e6e6e6"),
  };
}

/** Rounded-rectangle slab, centred on the origin, thin in Y. */
function makeSlab() {
  const w = SLAB.w;
  const d = SLAB.d;
  const r = 0.35;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -d / 2);
  s.lineTo(w / 2 - r, -d / 2);
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  s.lineTo(w / 2, d / 2 - r);
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  s.lineTo(-w / 2 + r, d / 2);
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  s.lineTo(-w / 2, -d / 2 + r);
  s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: SLAB.h, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); // extrusion now points up
  g.translate(0, -SLAB.h / 2, 0);
  return g;
}

function makeGrid() {
  const pts: number[] = [];
  const hw = SLAB.w / 2 - 0.35;
  const hd = SLAB.d / 2 - 0.35;
  for (let i = 0; i <= 6; i++) {
    const x = -hw + (i / 6) * hw * 2;
    pts.push(x, 0, -hd, x, 0, hd);
  }
  for (let i = 0; i <= 4; i++) {
    const z = -hd + (i / 4) * hd * 2;
    pts.push(-hw, 0, z, hw, 0, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3));
  return g;
}

const GLOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const GLOW_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
  void main(){
    float d = length(vUv - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, d); a *= a;
    gl_FragColor = vec4(uColor, a * uOpacity);
  }
`;

function Stack({
  quality,
  layers,
  defs,
  shared,
  onVisible,
  onHover,
}: {
  quality: Exclude<Quality, "static">;
  layers: StackLayerInput[];
  defs: LabelDef[];
  shared: Shared;
  onVisible: () => void;
  onHover: (hovered: number | null) => void;
}) {
  const cfg = QUALITY[quality];
  const n = layers.length;
  const [palette, setPalette] = useState<Palette>(readPalette);
  const [hovered, setHovered] = useState<number | null>(null);
  const hoverRef = useRef<number | null>(null);
  hoverRef.current = hovered;
  useEffect(() => onHover(hovered), [hovered, onHover]);

  const camera = useThree((s) => s.camera);
  const stack = useRef<THREE.Group>(null);
  const layerRefs = useRef<(THREE.Group | null)[]>([]);
  const chipRefs = useRef<(THREE.Mesh | null)[][]>([]);
  const cur = useRef<number[]>(layers.map((_, i) => layerTargetY(i, layers.length)));
  const glow = useRef<number[]>(layers.map(() => 0));
  const tmp = useRef(new THREE.Vector3());
  const first = useRef(true);

  const geo = useMemo(() => {
    const slab = makeSlab();
    return {
      slab,
      edges: new THREE.EdgesGeometry(slab, 20),
      grid: makeGrid(),
      chip: new THREE.BoxGeometry(0.6, 0.1, 0.6),
    };
  }, []);
  const chipEdges = useMemo(() => new THREE.EdgesGeometry(geo.chip), [geo]);
  const mats = useMemo(
    () =>
      layers.map(() => ({
        fill: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
        edge: new THREE.LineBasicMaterial({ transparent: true }),
        grid: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.1 }),
        chip: new THREE.MeshBasicMaterial({ transparent: true }),
        chipEdge: new THREE.LineBasicMaterial({ transparent: true }),
      })),
    [layers],
  );
  const connectors = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(Math.max(0, n - 1) * 2 * 2 * 3), 3),
    );
    return g;
  }, [n]);
  const pulses = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(Math.max(1, (n - 1) * 2) * 3), 3),
    );
    return g;
  }, [n]);
  const dust = useMemo(() => {
    const arr = new Float32Array(cfg.dust * 3);
    let seed = 4242;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < cfg.dust; i++) {
      arr[i * 3] = (rnd() - 0.5) * 11;
      arr[i * 3 + 1] = (rnd() - 0.5) * 8;
      arr[i * 3 + 2] = (rnd() - 0.5) * 8;
    }
    return arr;
  }, [cfg.dust]);
  const dustRef = useRef<THREE.Points>(null);
  const glowUniforms = useMemo(
    () => ({ uColor: { value: new THREE.Color() }, uOpacity: { value: 0.2 } }),
    [],
  );

  // theme changes: re-read the tokens
  useEffect(() => {
    const mo = new MutationObserver(() => setPalette(readPalette()));
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    camera.position.set(0, 4, 14.5);
    camera.lookAt(0, 0, 0);
  }, [camera]);

  useEffect(
    () => () => {
      geo.slab.dispose();
      geo.edges.dispose();
      geo.grid.dispose();
      geo.chip.dispose();
      chipEdges.dispose();
      connectors.dispose();
      pulses.dispose();
      for (const m of mats) Object.values(m).forEach((x) => x.dispose());
    },
    [geo, chipEdges, connectors, pulses, mats],
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 3);
    const pose = stackPose(shared.pointer.x, shared.pointer.y, shared.scroll, t);
    const g = stack.current;
    if (g) {
      g.rotation.y += (pose.rotY - g.rotation.y) * k;
      g.rotation.x += (pose.rotX - g.rotation.x) * k;
    }
    camera.position.z += (pose.camZ - camera.position.z) * k;
    camera.lookAt(0, 0, 0);

    const h = hoverRef.current;
    layers.forEach((l, i) => {
      cur.current[i] += (layerTargetY(i, n, shared.scroll, h) - cur.current[i]) * k;
      glow.current[i] += ((h === i ? 1 : 0) - glow.current[i]) * k;
      const y = cur.current[i] + Math.sin(t * 0.6 + i * 1.3) * 0.03;
      const lg = layerRefs.current[i];
      if (lg) lg.position.y = y;
      const m = mats[i];
      const gl = glow.current[i];
      m.edge.color.copy(palette.accent2).lerp(palette.accent, gl);
      m.edge.opacity = 0.55 + 0.45 * gl;
      m.fill.color.copy(palette.accent2);
      m.fill.opacity = 0.1 + 0.1 * gl;
      m.grid.color.copy(palette.accent2);
      m.chip.color.copy(palette.accent).lerp(palette.fg, 0.1);
      m.chip.opacity = 0.28 + 0.3 * gl;
      m.chipEdge.color.copy(palette.accent);
      m.chipEdge.opacity = 0.7 + 0.3 * gl;
      l.skills.forEach((_, s) => {
        const c = chipRefs.current[i]?.[s];
        if (c) c.position.y = SLAB.h / 2 + 0.05 + 0.05 + Math.sin(t * 0.9 + i + s) * 0.02 + gl * 0.1;
      });
    });

    // glass pillars between layers + pulses of light travelling along them
    const cp = connectors.attributes.position as THREE.BufferAttribute;
    const pp = pulses.attributes.position as THREE.BufferAttribute;
    const cx = SLAB.w / 2 - 0.5;
    const cz = -(SLAB.d / 2 - 0.5);
    for (let i = 0; i < n - 1; i++) {
      const yA = cur.current[i];
      const yB = cur.current[i + 1];
      [-cx, cx].forEach((x, side) => {
        const e = i * 2 + side;
        cp.setXYZ(e * 2, x, yA, cz);
        cp.setXYZ(e * 2 + 1, x, yB, cz);
        const ph = (t * 0.22 + i * 0.37 + side * 0.5) % 1;
        pp.setXYZ(e, x, yA + (yB - yA) * ph, cz);
      });
    }
    cp.needsUpdate = true;
    pp.needsUpdate = true;
    if (dustRef.current) dustRef.current.rotation.y = t * 0.015;

    // labels: plain DOM (not drei <Html>, which unmounts a root during render under React 19)
    defs.forEach((d, idx) => {
      const el = shared.labelEls[idx];
      if (!el || !g) return;
      const y = cur.current[d.layer] ?? 0;
      if (d.kind === "title")
        tmp.current.set(-SLAB.w / 2 - 0.05, y - SLAB.h / 2, SLAB.d / 2);
      else {
        const p = slotOf(d.slot, layers[d.layer].skills.length);
        tmp.current.set(p.x, y + 0.5, p.z);
      }
      g.localToWorld(tmp.current);
      tmp.current.project(camera);
      const x = (tmp.current.x * 0.5 + 0.5) * state.size.width;
      const yy = (-tmp.current.y * 0.5 + 0.5) * state.size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${yy.toFixed(1)}px, 0) translate(${d.kind === "title" ? "-100%" : "-50%"}, -50%)`;
      el.style.visibility = tmp.current.z < 1 ? "visible" : "hidden";
    });

    glowUniforms.uColor.value.copy(palette.accent);
    if (first.current) {
      first.current = false;
      onVisible();
    }
  });

  const bottomY = layerTargetY(n - 1, n) - 1.6;
  return (
    <>
      <mesh position={[0, bottomY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11, 11]} />
        <shaderMaterial
          uniforms={glowUniforms}
          vertexShader={GLOW_VERT}
          fragmentShader={GLOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>
      <group ref={stack} rotation={[0, BASE_YAW, 0]}>
        {layers.map((l, i) => (
          <group
            key={`${i}-${l.title}`}
            ref={(r) => {
              layerRefs.current[i] = r;
            }}
            position={[0, layerTargetY(i, n), 0]}
          >
            <mesh
              geometry={geo.slab}
              material={mats[i].fill}
              {...(cfg.hover
                ? {
                    onPointerOver: (e: { stopPropagation: () => void }) => {
                      e.stopPropagation();
                      setHovered(i);
                    },
                    onPointerOut: () => setHovered((x) => (x === i ? null : x)),
                  }
                : {})}
            />
            <lineSegments geometry={geo.edges} material={mats[i].edge} />
            <lineSegments
              geometry={geo.grid}
              material={mats[i].grid}
              position={[0, SLAB.h / 2 + 0.002, 0]}
            />
            {l.skills.map((s, k) => {
              const p = slotOf(k, l.skills.length);
              return (
                <mesh
                  key={s}
                  ref={(r) => {
                    (chipRefs.current[i] ??= [])[k] = r;
                  }}
                  geometry={geo.chip}
                  material={mats[i].chip}
                  position={[p.x, SLAB.h / 2 + 0.1, p.z]}
                >
                  <lineSegments geometry={chipEdges} material={mats[i].chipEdge} />
                </mesh>
              );
            })}
          </group>
        ))}
        {n > 1 && (
          <>
            <lineSegments geometry={connectors}>
              <lineBasicMaterial color={palette.accent2} transparent opacity={0.3} />
            </lineSegments>
            <points geometry={pulses}>
              <pointsMaterial
                color={palette.accent}
                size={0.14}
                transparent
                opacity={0.95}
                sizeAttenuation
                depthWrite={false}
              />
            </points>
          </>
        )}
      </group>
      {cfg.dust > 0 && (
        <points ref={dustRef}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[dust, 3]} />
          </bufferGeometry>
          <pointsMaterial
            color={palette.accent2}
            size={0.03}
            transparent
            opacity={0.5}
            sizeAttenuation
            depthWrite={false}
          />
        </points>
      )}
    </>
  );
}

export default function DeveloperUniverse({
  quality,
  layers: allLayers,
  onReady,
  onFail,
}: {
  quality: Exclude<Quality, "static">;
  layers: StackLayerInput[];
  onReady: () => void;
  onFail: () => void;
}) {
  const perLayer = QUALITY[quality].perLayer;
  const layers = useMemo(
    () => allLayers.map((l) => ({ ...l, skills: l.skills.slice(0, perLayer) })),
    [allLayers, perLayer],
  );
  const wrap = useRef<HTMLDivElement>(null);
  const shared = useRef<Shared>({ pointer: { x: 0, y: 0 }, scroll: 0, labelEls: [] });
  const [hovered, setHovered] = useState<number | null>(null);
  const onHover = useCallback((h: number | null) => setHovered(h), []);
  const defs = useMemo<LabelDef[]>(
    () =>
      layers.flatMap((l, i) => [
        { kind: "title" as const, layer: i, slot: 0, text: l.title },
        ...l.skills.map((s, k) => ({ kind: "skill" as const, layer: i, slot: k, text: s })),
      ]),
    [layers],
  );
  const [active, setActive] = useState(true);
  const [dpr, setDpr] = useState(QUALITY[quality].dprMax);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const s = shared.current;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      s.pointer.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      s.pointer.y = Math.max(-1, Math.min(1, -(((e.clientY - r.top) / r.height) * 2 - 1)));
    };
    const onScroll = () => {
      s.scroll = scrollProgress(window.scrollY, Math.max(1, el.offsetHeight * 1.5));
    };
    const sync = () => setActive(!document.hidden && visible);
    let visible = true;
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      sync();
    });
    io.observe(el);
    if (quality === "full") window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", sync);
    onScroll();
    const canvas = el.querySelector("canvas");
    const lost = (e: Event) => {
      e.preventDefault();
      onFail();
    };
    canvas?.addEventListener("webglcontextlost", lost);
    return () => {
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", sync);
      canvas?.removeEventListener("webglcontextlost", lost);
    };
  }, [quality, onFail]);

  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden="true">
      <Canvas
        dpr={dpr}
        frameloop={active ? "always" : "never"}
        camera={{ position: [0, 4, 14.5], fov: 30 }}
        gl={{
          antialias: quality === "full",
          alpha: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(1, d - 0.5))}
          onFallback={onFail}
        />
        <Stack
          quality={quality}
          layers={layers}
          defs={defs}
          shared={shared.current}
          onVisible={onReady}
          onHover={onHover}
        />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {defs.map((d, i) => {
          const lit = hovered === d.layer;
          const title = d.kind === "title";
          return (
            <span
              key={`${d.layer}-${d.kind}-${d.text}`}
              data-universe-label
              ref={(el) => {
                shared.current.labelEls[i] = el;
              }}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                visibility: "hidden",
                fontFamily: "var(--font-mono, monospace)",
                fontSize: title ? 11 : 11.5,
                whiteSpace: "nowrap",
                paddingRight: title ? 8 : 0,
                color: title || lit ? "var(--accent)" : "var(--fg)",
                opacity: title ? (lit ? 1 : 0.8) : lit ? 1 : 0.85,
                transition: "opacity .25s, color .25s",
              }}
            >
              {d.text}
            </span>
          );
        })}
      </div>
    </div>
  );
}

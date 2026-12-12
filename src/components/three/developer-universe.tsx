"use client";

/*
 * This file is imperative three.js driven from R3F's frame loop (mutating meshes, uniforms and buffers every frame),
 * which is exactly what React Compiler's render-purity rules forbid in ordinary components. The per-frame work lives in
 * useFrame callbacks and effects, never in render output, so those rules are switched off for this file only.
 */
/* eslint-disable react-hooks/immutability, react-hooks/refs, react-hooks/preserve-manual-memoization */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  cameraFor,
  connections,
  layoutNodes,
  magnetPull,
  neighboursOf,
  nodeCountFor,
  nodePosition,
  ORBITS,
  QUALITY,
  scrollProgress,
  type NodeLayout,
  type Quality,
} from "@/lib/universe";

type Palette = { accent: THREE.Color; accent2: THREE.Color; fg: THREE.Color };
type Shared = {
  pointer: { x: number; y: number }; // -1..1 over the canvas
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

const CORE_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vNoise;
  // cheap 3D value noise
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
  float n(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x), f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x), f.y), f.z);
  }
  void main(){
    float d = n(normal * 2.2 + uTime * 0.35);
    vNoise = d;
    vec3 p = position + normal * (d - 0.5) * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const CORE_FRAG = /* glsl */ `
  uniform vec3 uA; uniform vec3 uB; uniform float uBoost;
  varying vec3 vNormal; varying vec3 vView; varying float vNoise;
  void main(){
    float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.2);
    vec3 col = mix(uA, uB, clamp(fres + vNoise * 0.5, 0.0, 1.0));
    col += fres * 0.5 * uBoost;
    gl_FragColor = vec4(col, 0.55 + fres * 0.45);
  }
`;

function Core({
  palette,
  detail,
  shared,
}: {
  palette: Palette;
  detail: number;
  shared: Shared;
}) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const shell = useRef<THREE.Mesh>(null);
  const group = useRef<THREE.Group>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uA: { value: new THREE.Color() },
      uB: { value: new THREE.Color() },
      uBoost: { value: 0 },
    }),
    [],
  );
  useFrame((s, dt) => {
    uniforms.uTime.value = s.clock.elapsedTime;
    uniforms.uA.value.copy(palette.accent);
    uniforms.uB.value.copy(palette.accent2);
    uniforms.uBoost.value = 0.4 + Math.abs(Math.sin(s.clock.elapsedTime * 0.8)) * 0.6;
    if (shell.current) {
      shell.current.rotation.y -= dt * 0.25;
      shell.current.rotation.x += dt * 0.1;
    }
    if (group.current) group.current.scale.setScalar(1 - shared.scroll * 0.35);
  });
  return (
    <group ref={group}>
      <mesh>
        <icosahedronGeometry args={[1, detail]} />
        <shaderMaterial
          ref={mat}
          uniforms={uniforms}
          vertexShader={CORE_VERT}
          fragmentShader={CORE_FRAG}
          transparent
        />
      </mesh>
      <mesh ref={shell} scale={1.45}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color={palette.accent2} wireframe transparent opacity={0.22} />
      </mesh>
    </group>
  );
}

function Geometry({ shape }: { shape: NodeLayout["shape"] }) {
  switch (shape) {
    case "octahedron":
      return <octahedronGeometry args={[0.2]} />;
    case "icosahedron":
      return <icosahedronGeometry args={[0.2, 0]} />;
    case "box":
      return <boxGeometry args={[0.28, 0.28, 0.28]} />;
    case "tetrahedron":
      return <tetrahedronGeometry args={[0.24]} />;
    case "dodecahedron":
      return <dodecahedronGeometry args={[0.2]} />;
    default:
      return <torusGeometry args={[0.16, 0.06, 8, 16]} />;
  }
}

function Scene({
  quality,
  labels,
  shared,
  onVisible,
  onHover,
}: {
  quality: Exclude<Quality, "static">;
  labels: string[];
  shared: Shared;
  onVisible: () => void;
  onHover: (hovered: number | null, near: number[]) => void;
}) {
  const cfg = QUALITY[quality];
  const [palette, setPalette] = useState<Palette>(readPalette);
  const layouts = useMemo(
    () => layoutNodes(nodeCountFor(cfg.maxNodes, labels.length)),
    [cfg.maxNodes, labels.length],
  );
  const edges = useMemo(() => connections(layouts), [layouts]);
  const [hovered, setHovered] = useState<number | null>(null);
  const neighbours = useMemo(
    () => (hovered === null ? new Set<number>() : neighboursOf(hovered, edges)),
    [hovered, edges],
  );

  useEffect(() => {
    onHover(hovered, [...neighbours]);
  }, [hovered, neighbours, onHover]);

  const nodeRefs = useRef<(THREE.Group | null)[]>([]);
  const positions = useRef<THREE.Vector3[]>(layouts.map(() => new THREE.Vector3()));
  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(edges.length * 6), 3),
    );
    return g;
  }, [edges]);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const mouse3 = useRef(new THREE.Vector3());
  const label3 = useRef(new THREE.Vector3());

  // theme changes: re-read the tokens
  useEffect(() => {
    const mo = new MutationObserver(() => setPalette(readPalette()));
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    return () => mo.disconnect();
  }, []);

  const particles = useMemo(() => {
    const arr = new Float32Array(cfg.particles * 3);
    let seed = 1337;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < cfg.particles; i++) {
      const r = 2 + rnd() * 6;
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      arr[i * 3] = r * Math.sin(ph) * Math.cos(th);
      arr[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7;
      arr[i * 3 + 2] = r * Math.cos(ph);
    }
    return arr;
  }, [cfg.particles]);
  const pts = useRef<THREE.Points>(null);
  const first = useRef(true);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const cam = cameraFor(shared.pointer.x, shared.pointer.y, shared.scroll);
    const k = 1 - Math.exp(-dt * 3);
    camera.position.x += (cam.x - camera.position.x) * k;
    camera.position.y += (cam.y - camera.position.y) * k;
    camera.position.z += (cam.z - camera.position.z) * k;
    camera.lookAt(0, 0, 0);

    // pointer in scene XY (approx. at z=0)
    mouse3.current.set(shared.pointer.x * 4.2, shared.pointer.y * 3.4, 0);
    const lp = lineGeo.attributes.position as THREE.BufferAttribute;
    layouts.forEach((l, i) => {
      const p = nodePosition(l, t, shared.scroll);
      const v = positions.current[i];
      v.set(p.x, p.y, p.z);
      if (cfg.hover) {
        const pull = magnetPull(p, { x: mouse3.current.x, y: mouse3.current.y });
        v.x += pull.x;
        v.y += pull.y;
      }
      const el = shared.labelEls[i];
      if (el) {
        // Labels are plain DOM (not drei <Html>, which mounts a React root inside render and trips React 19's
        // "synchronously unmount a root" error); project the node's position to screen each frame.
        label3.current.set(v.x, v.y + 0.5, v.z).project(camera);
        const x = (label3.current.x * 0.5 + 0.5) * state.size.width;
        const y = (-label3.current.y * 0.5 + 0.5) * state.size.height;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.visibility = label3.current.z < 1 ? "visible" : "hidden";
      }
      const g = nodeRefs.current[i];
      if (g) {
        g.position.copy(v);
        g.rotation.x = t * 0.5 + i;
        g.rotation.y = t * 0.7 + i;
      }
    });
    edges.forEach(([a, b], e) => {
      const A = a < 0 ? null : positions.current[a];
      const B = positions.current[b];
      lp.setXYZ(e * 2, A ? A.x : 0, A ? A.y : 0, A ? A.z : 0);
      lp.setXYZ(e * 2 + 1, B.x, B.y, B.z);
    });
    lp.needsUpdate = true;
    if (cfg.trails)
      rings.forEach((r, i) => {
        (r.material as THREE.LineDashedMaterial).dashSize = 0.15 + 0.05 * Math.sin(t + i);
        r.rotation.y = t * 0.03 * (i % 2 ? -1 : 1);
      });
    if (pts.current) pts.current.rotation.y = t * 0.02;
    if (first.current) {
      first.current = false;
      onVisible();
    }
    void invalidate;
  });

  const ringGeos = useMemo(
    () =>
      ORBITS.map((o) => {
        const c = new THREE.EllipseCurve(0, 0, o.radius, o.radius, 0, Math.PI * 2);
        const g = new THREE.BufferGeometry().setFromPoints(
          c.getPoints(96).map((p) => new THREE.Vector3(p.x, 0, p.y)),
        );
        return g;
      }),
    [],
  );

  const rings = useMemo(
    () =>
      ringGeos.map((g) => {
        const m = new THREE.LineDashedMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.25,
          dashSize: 0.15,
          gapSize: 0.2,
        });
        const line = new THREE.Line(g, m);
        line.computeLineDistances();
        return line;
      }),
    [ringGeos],
  );
  useEffect(() => {
    rings.forEach((r) =>
      (r.material as THREE.LineDashedMaterial).color.copy(palette.accent2),
    );
  }, [rings, palette]);

  return (
    <>
      <Core palette={palette} detail={cfg.coreDetail} shared={shared} />
      {ORBITS.map((o, i) => (
        <group key={i} rotation={[o.tiltX, 0, o.tiltZ]}>
          <primitive object={rings[i]} />
        </group>
      ))}
      {cfg.connections && (
        <lineSegments geometry={lineGeo}>
          <lineBasicMaterial color={palette.accent} transparent opacity={0.18} />
        </lineSegments>
      )}
      {layouts.map((l, i) => {
        const active = hovered === i;
        const near = neighbours.has(i);
        return (
          <group
            key={l.index}
            ref={(r) => {
              nodeRefs.current[i] = r;
            }}
            scale={active ? 1.7 : near ? 1.3 : 1}
            {...(cfg.hover
              ? {
                  onPointerOver: (e: { stopPropagation: () => void }) => {
                    e.stopPropagation();
                    setHovered(i);
                  },
                  onPointerOut: () => setHovered((h) => (h === i ? null : h)),
                }
              : {})}
          >
            <mesh>
              <Geometry shape={l.shape} />
              <meshBasicMaterial
                color={active || near ? palette.accent : palette.accent2}
                wireframe={!active}
              />
            </mesh>
          </group>
        );
      })}
      <points ref={pts}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={palette.accent2}
          size={0.035}
          transparent
          opacity={0.55}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </>
  );
}

export default function DeveloperUniverse({
  quality,
  labels,
  onReady,
  onFail,
}: {
  quality: Exclude<Quality, "static">;
  labels: string[];
  onReady: () => void;
  onFail: () => void;
}) {
  const cfg = QUALITY[quality];
  const wrap = useRef<HTMLDivElement>(null);
  const shared = useRef<Shared>({ pointer: { x: 0, y: 0 }, scroll: 0, labelEls: [] });
  const [hover, setHover] = useState<{ hovered: number | null; near: Set<number> }>({
    hovered: null,
    near: new Set(),
  });
  const onHover = useCallback(
    (hovered: number | null, near: number[]) =>
      setHover({ hovered, near: new Set(near) }),
    [],
  );
  const nodeCount = nodeCountFor(cfg.maxNodes, labels.length);
  const [active, setActive] = useState(true);
  const [dpr, setDpr] = useState(cfg.dprMax);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const s = shared.current;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      s.pointer.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      s.pointer.y = Math.max(
        -1,
        Math.min(1, -(((e.clientY - r.top) / r.height) * 2 - 1)),
      );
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
    if (quality === "full")
      window.addEventListener("pointermove", onMove, { passive: true });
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
        camera={{ position: [0, 0, 11.8], fov: 45 }}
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
        <Scene
          quality={quality}
          labels={labels}
          shared={shared.current}
          onVisible={onReady}
          onHover={onHover}
        />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels.slice(0, nodeCount).map((text, i) => {
          const lit = hover.hovered === i || hover.near.has(i);
          return (
            <span
              key={i}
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
                fontSize: 11,
                whiteSpace: "nowrap",
                color: lit ? "var(--accent)" : "var(--muted)",
                opacity: lit ? 1 : 0.55,
                transition: "opacity .2s, color .2s",
              }}
            >
              {text}
            </span>
          );
        })}
      </div>
    </div>
  );
}

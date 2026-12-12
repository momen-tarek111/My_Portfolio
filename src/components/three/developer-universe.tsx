"use client";

/*
 * This file is imperative three.js driven from R3F's frame loop (mutating meshes, materials and buffers every frame),
 * which is exactly what React Compiler's render-purity rules forbid in ordinary components. The per-frame work lives in
 * useFrame callbacks and effects, never in render output, so those rules are switched off for this file only.
 */
/* eslint-disable react-hooks/immutability, react-hooks/refs */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { QUALITY, easeOutCubic, scrollProgress, type Quality } from "@/lib/universe";
import {
  AXIS_TILT,
  GLOBE_RADIUS,
  SPIN_SPEED,
  fibonacciSphere,
  groupCss,
  type GlobeSkill,
} from "@/lib/skill-globe";

type Palette = { accent: THREE.Color; accent2: THREE.Color; fg: THREE.Color; groups: THREE.Color[] };
type Shared = {
  pointer: { x: number; y: number }; // -1..1 over the page
  drag: number; // yaw added by dragging with a finger or mouse
  dragVel: number; // radians/second left over from a flick
  scroll: number; // 0..1
  labelEls: (HTMLElement | null)[]; // DOM labels, positioned from the frame loop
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
  const accent = get("--accent", "#00e5a0");
  const accent2 = get("--accent-2", "#7dd3fc");
  const fg = get("--fg", "#e6e6e6");
  return {
    accent,
    accent2,
    fg,
    groups: [accent, accent2, accent.clone().lerp(accent2, 0.5), fg],
  };
}

const FRESNEL_VERT = /* glsl */ `
  varying vec3 vNormal; varying vec3 vView;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const FRESNEL_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uPower; uniform float uOpacity; uniform float uTime;
  varying vec3 vNormal; varying vec3 vView;
  void main(){
    float f = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), uPower);
    float scan = 0.85 + 0.15 * sin(gl_FragCoord.y * 0.35 - uTime * 2.0);
    gl_FragColor = vec4(uColor, f * uOpacity * scan);
  }
`;

function Globe({
  quality,
  skills,
  shared,
  hovered,
  onVisible,
}: {
  quality: Exclude<Quality, "static">;
  skills: GlobeSkill[];
  shared: Shared;
  hovered: number | null;
  onVisible: () => void;
}) {
  const cfg = QUALITY[quality];
  const n = skills.length;
  const [palette, setPalette] = useState<Palette>(readPalette);
  const hoverRef = useRef<number | null>(null);
  hoverRef.current = hovered;

  const camera = useThree((s) => s.camera);
  const outer = useRef<THREE.Group>(null); // scale on scroll + pointer tilt
  const spinGroup = useRef<THREE.Group>(null); // the turning globe
  const core = useRef<THREE.Mesh>(null);
  const dotRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dustRef = useRef<THREE.Points>(null);
  const spin = useRef(0);
  const speed = useRef(1);
  const pop = useRef<number[]>(skills.map(() => 0)); // 0..1 highlight amount per skill
  const tmp = useRef(new THREE.Vector3());
  const first = useRef(true);

  const pts = useMemo(
    () => fibonacciSphere(n).map((p) => new THREE.Vector3(p.x, p.y, p.z).multiplyScalar(GLOBE_RADIUS)),
    [n],
  );
  const wire = useMemo(
    () => new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(GLOBE_RADIUS * 0.86, 2)),
    [],
  );
  const wireMat = useMemo(
    () => new THREE.LineBasicMaterial({ transparent: true, opacity: 0.15, depthWrite: false }),
    [],
  );
  const ringGeo = useMemo(() => {
    const c = new THREE.EllipseCurve(0, 0, GLOBE_RADIUS * 1.28, GLOBE_RADIUS * 1.28, 0, Math.PI * 2);
    return new THREE.BufferGeometry().setFromPoints(
      c.getPoints(128).map((p) => new THREE.Vector3(p.x, p.y, 0)),
    );
  }, []);
  const ringMatA = useMemo(() => new THREE.LineBasicMaterial({ transparent: true, opacity: 0.4 }), []);
  const ringMatB = useMemo(() => new THREE.LineBasicMaterial({ transparent: true, opacity: 0.22 }), []);
  const ringA = useMemo(() => new THREE.Line(ringGeo, ringMatA), [ringGeo, ringMatA]);
  const ringB = useMemo(() => new THREE.Line(ringGeo, ringMatB), [ringGeo, ringMatB]);
  const dotMats = useMemo(
    () => [0, 1, 2, 3].map(() => new THREE.MeshBasicMaterial({ transparent: true })),
    [],
  );
  const dotGeo = useMemo(() => new THREE.SphereGeometry(0.075, 12, 12), []);
  const links = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * 6), 3));
    g.setDrawRange(0, 0);
    return g;
  }, [n]);
  const linkMat = useMemo(() => new THREE.LineBasicMaterial({ transparent: true, opacity: 0.7 }), []);
  const shellU = useMemo(
    () => ({ uColor: { value: new THREE.Color() }, uPower: { value: 2.4 }, uOpacity: { value: 0.9 }, uTime: { value: 0 } }),
    [],
  );
  const coreU = useMemo(
    () => ({ uColor: { value: new THREE.Color() }, uPower: { value: 1.4 }, uOpacity: { value: 1 }, uTime: { value: 0 } }),
    [],
  );
  const dust = useMemo(() => {
    const arr = new Float32Array(cfg.dust * 3);
    let seed = 777;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < cfg.dust; i++) {
      const r = 4 + rnd() * 3.5;
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      arr[i * 3] = r * Math.sin(ph) * Math.cos(th);
      arr[i * 3 + 1] = r * Math.cos(ph) * 0.8;
      arr[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    return arr;
  }, [cfg.dust]);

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
    camera.position.set(0, 0.6, 11.5);
    camera.lookAt(0, 0, 0);
  }, [camera]);

  useEffect(
    () => () => {
      wire.dispose();
      wireMat.dispose();
      ringGeo.dispose();
      ringMatA.dispose();
      ringMatB.dispose();
      dotMats.forEach((m) => m.dispose());
      dotGeo.dispose();
      links.dispose();
      linkMat.dispose();
    },
    [wire, wireMat, ringGeo, ringMatA, ringMatB, dotMats, dotGeo, links, linkMat],
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 4);
    const h = hoverRef.current;

    // constant 360° turn (slower while a skill is highlighted); a flick adds momentum that fades out
    speed.current += ((h === null ? 1 : 0.2) - speed.current) * k;
    shared.drag += shared.dragVel * Math.min(dt, 0.05);
    shared.dragVel *= Math.exp(-dt * 2.5);
    spin.current += Math.min(dt, 0.05) * SPIN_SPEED * speed.current + shared.drag;
    shared.drag = 0;
    if (spinGroup.current) spinGroup.current.rotation.y = spin.current;

    if (outer.current) {
      const s = 1 - easeOutCubic(shared.scroll) * 0.3;
      outer.current.scale.setScalar(s);
      outer.current.rotation.x += (-shared.pointer.y * 0.12 - outer.current.rotation.x) * k;
      outer.current.rotation.y += (shared.pointer.x * 0.25 - outer.current.rotation.y) * k;
    }
    ringA.rotation.z = t * 0.12;
    ringB.rotation.z = -t * 0.08;
    if (core.current) core.current.scale.setScalar(1 + Math.sin(t * 1.4) * 0.06);
    if (dustRef.current) dustRef.current.rotation.y = t * 0.02;

    shellU.uTime.value = t;
    coreU.uTime.value = t;
    shellU.uColor.value.copy(palette.accent2);
    coreU.uColor.value.copy(palette.accent);
    wireMat.color.copy(palette.accent2);
    ringMatA.color.copy(palette.accent);
    ringMatB.color.copy(palette.accent2);
    linkMat.color.copy(h === null ? palette.accent : (palette.groups[skills[h].group % 4] ?? palette.accent));
    dotMats.forEach((m, i) => m.color.copy(palette.groups[i]));

    // labels: plain DOM (not drei <Html>, which unmounts a root during render under React 19)
    const g = spinGroup.current;
    const lp = links.attributes.position as THREE.BufferAttribute;
    let segs = 0;
    skills.forEach((sk, i) => {
      pop.current[i] += ((h === i ? 1 : 0) - pop.current[i]) * k;
      const dot = dotRefs.current[i];
      if (dot) dot.scale.setScalar(1 + pop.current[i] * 1.2);
      if (h !== null && i !== h && sk.group === skills[h].group) {
        lp.setXYZ(segs * 2, pts[h].x, pts[h].y, pts[h].z);
        lp.setXYZ(segs * 2 + 1, pts[i].x, pts[i].y, pts[i].z);
        segs++;
      }
      const el = shared.labelEls[i];
      if (!el || !g) return;
      tmp.current.copy(pts[i]);
      g.localToWorld(tmp.current);
      const depth = Math.min(1, Math.max(0, (tmp.current.z / GLOBE_RADIUS + 1) / 2));
      tmp.current.project(camera);
      const x = (tmp.current.x * 0.5 + 0.5) * state.size.width;
      const y = (-tmp.current.y * 0.5 + 0.5) * state.size.height;
      const sc = 0.78 + 0.32 * depth + pop.current[i] * 0.18;
      el.style.setProperty("--depth", (0.22 + 0.78 * depth).toFixed(2));
      el.style.zIndex = String(Math.round(depth * 100) + (h === i ? 200 : 0));
      el.style.pointerEvents = depth > 0.45 && cfg.hover ? "auto" : "none";
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -135%) scale(${sc.toFixed(3)})`;
      el.style.visibility = tmp.current.z < 1 ? "visible" : "hidden";
    });
    lp.needsUpdate = true;
    links.setDrawRange(0, segs * 2);

    if (first.current) {
      first.current = false;
      onVisible();
    }
  });

  return (
    <>
      <group ref={outer}>
        <group rotation={[0, 0, AXIS_TILT]}>
          {/* glowing core + fresnel shell */}
          <mesh ref={core}>
            <icosahedronGeometry args={[0.55, 2]} />
            <shaderMaterial
              uniforms={coreU}
              vertexShader={FRESNEL_VERT}
              fragmentShader={FRESNEL_FRAG}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[GLOBE_RADIUS * 0.86, 48, 32]} />
            <shaderMaterial
              uniforms={shellU}
              vertexShader={FRESNEL_VERT}
              fragmentShader={FRESNEL_FRAG}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <group ref={spinGroup}>
            <lineSegments geometry={wire} material={wireMat} />
            {skills.map((sk, i) => (
              <mesh
                key={sk.name}
                ref={(r) => {
                  dotRefs.current[i] = r;
                }}
                geometry={dotGeo}
                material={dotMats[sk.group % 4]}
                position={pts[i]}
              />
            ))}
            <lineSegments geometry={links} material={linkMat} />
          </group>
          <group rotation={[1.15, 0, 0]}>
            <primitive object={ringA} />
          </group>
          <group rotation={[-0.6, 0.5, 0]} scale={1.12}>
            <primitive object={ringB} />
          </group>
        </group>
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
  skills,
  onReady,
  onFail,
}: {
  quality: Exclude<Quality, "static">;
  skills: GlobeSkill[];
  onReady: () => void;
  onFail: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const shared = useRef<Shared>({
    pointer: { x: 0, y: 0 },
    drag: 0,
    dragVel: 0,
    scroll: 0,
    labelEls: [],
  });
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = useMemo(() => skills.slice(0, QUALITY[quality].maxSkills), [skills, quality]);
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
    // drag to spin it (finger or mouse); vertical page scrolling still works (touch-action: pan-y)
    let down: { id: number; x: number; t: number } | null = null;
    const pd = (e: PointerEvent) => {
      down = { id: e.pointerId, x: e.clientX, t: performance.now() };
    };
    const pm = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x;
      const now = performance.now();
      s.drag += dx * 0.012;
      s.dragVel = (dx * 0.012) / Math.max(0.016, (now - down.t) / 1000);
      down = { id: down.id, x: e.clientX, t: now };
    };
    const pu = () => {
      down = null;
    };
    el.addEventListener("pointerdown", pd);
    el.addEventListener("pointermove", pm);
    el.addEventListener("pointerup", pu);
    el.addEventListener("pointercancel", pu);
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
      el.removeEventListener("pointerdown", pd);
      el.removeEventListener("pointermove", pm);
      el.removeEventListener("pointerup", pu);
      el.removeEventListener("pointercancel", pu);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", sync);
      canvas?.removeEventListener("webglcontextlost", lost);
    };
  }, [quality, onFail]);

  return (
    <div
      ref={wrap}
      className="absolute inset-0"
      style={{ touchAction: "pan-y" }}
      aria-hidden="true"
    >
      <Canvas
        dpr={dpr}
        frameloop={active ? "always" : "never"}
        camera={{ position: [0, 0.6, 11.5], fov: 35 }}
        gl={{
          antialias: quality === "full",
          alpha: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        {/* a slow phone only gets a lower resolution: it keeps the 3D instead of dropping to the still picture */}
        <PerformanceMonitor
          bounds={() => [12, 120]}
          onDecline={() => setDpr((d) => Math.max(1, d - 0.5))}
        />
        <Globe
          quality={quality}
          skills={shown}
          shared={shared.current}
          hovered={hovered}
          onVisible={onReady}
        />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {shown.map((sk, i) => {
          const lit = hovered === i;
          const same = hovered !== null && shown[hovered].group === sk.group;
          return (
            <span
              key={sk.name}
              data-universe-label
              ref={(el) => {
                shared.current.labelEls[i] = el;
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setHovered(i);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse") setHovered((h) => (h === i ? null : h));
              }}
              onClick={(e) => {
                if ((e.nativeEvent as PointerEvent).pointerType === "mouse") return;
                setHovered((h) => (h === i ? null : i));
              }}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                visibility: "hidden",
                cursor: "default",
                fontFamily: "var(--font-mono, monospace)",
                fontSize: 11.5,
                lineHeight: 1,
                whiteSpace: "nowrap",
                padding: "4px 9px",
                borderRadius: 999,
                color: groupCss(sk.group),
                border: `1px solid color-mix(in srgb, ${groupCss(sk.group)} ${lit ? 90 : 35}%, transparent)`,
                background: lit
                  ? `color-mix(in srgb, ${groupCss(sk.group)} 18%, var(--bg))`
                  : "color-mix(in srgb, var(--bg) 62%, transparent)",
                backdropFilter: "blur(3px)",
                boxShadow: lit ? `0 0 18px color-mix(in srgb, ${groupCss(sk.group)} 55%, transparent)` : "none",
                opacity: lit ? 1 : hovered !== null && !same ? "calc(0.35 * var(--depth, 1))" : "var(--depth, 1)",
                transition: "opacity .25s, border-color .25s, background .25s, box-shadow .25s",
              }}
            >
              {sk.name}
            </span>
          );
        })}
      </div>
    </div>
  );
}

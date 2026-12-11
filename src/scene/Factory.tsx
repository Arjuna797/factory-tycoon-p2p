import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { M } from './materials';
import { HALL } from './layout';
import type { Quality } from '@/state/settingsStore';

const { xMin, xMax, zMin, zMax, eave, ridge } = HALL;
const W = xMax - xMin;
const D = zMax - zMin;

/** Draws text onto a canvas texture (uses the already-loaded web fonts — no network). */
export function textTexture(lines: { text: string; size: number; color: string; weight?: number }[], w = 1024, h = 256, bg = 'rgba(0,0,0,0)') {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const total = lines.reduce((s, l) => s + l.size * 1.25, 0);
  let y = h / 2 - total / 2;
  for (const l of lines) {
    ctx.font = `${l.weight ?? 700} ${l.size}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = l.color;
    y += (l.size * 1.25) / 2;
    ctx.fillText(l.text, w / 2, y);
    y += (l.size * 1.25) / 2;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function gradientTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  return t;
}

/** Instanced boxes from a list of [position, scale, rotation] tuples. */
export function BoxInstances({ items, material, castShadow = true, receiveShadow = false }: { items: { p: [number, number, number]; s: [number, number, number]; r?: [number, number, number] }[]; material: THREE.Material; castShadow?: boolean; receiveShadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useLayoutEffect(() => {
    const m = ref.current!;
    const o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.scale.set(...it.s);
      o.rotation.set(...(it.r ?? [0, 0, 0]));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geo, material, items.length]} castShadow={castShadow} receiveShadow={receiveShadow} frustumCulled={false} />;
}

function Structure() {
  const columns = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let x = xMin; x <= xMax; x += 12) for (const z of [zMin, -12, 12, zMax]) out.push({ p: [x, eave / 2, z], s: [0.55, eave, 0.55] });
    return out;
  }, []);
  const truss = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; r?: [number, number, number] }[] = [];
    const slope = Math.atan2(ridge - eave, D / 2);
    const len = Math.hypot(ridge - eave, D / 2);
    for (let x = xMin; x <= xMax; x += 12) {
      out.push({ p: [x, (eave + ridge) / 2, zMin / 2], s: [0.35, 0.45, len], r: [-slope, 0, 0] });
      out.push({ p: [x, (eave + ridge) / 2, zMax / 2], s: [0.35, 0.45, len], r: [slope, 0, 0] });
      out.push({ p: [x, eave, 0], s: [0.3, 0.3, D] });
      for (let k = -5; k <= 5; k++) {
        const z = (k / 6) * (D / 2);
        const h = ridge - eave - (Math.abs(z) / (D / 2)) * (ridge - eave);
        out.push({ p: [x, eave + h / 2, z], s: [0.14, h, 0.14] });
        if (k !== 0) out.push({ p: [x, eave + h / 2, z - Math.sign(k) * 3], s: [0.12, Math.hypot(h, 6), 0.12], r: [Math.sign(k) * Math.atan2(6, h), 0, 0] });
      }
    }
    // Purlins along X
    for (let k = -6; k <= 6; k += 2) {
      const z = (k / 6) * (D / 2);
      const y = ridge - (Math.abs(z) / (D / 2)) * (ridge - eave) + 0.3;
      out.push({ p: [0, y, z], s: [W, 0.2, 0.2] });
    }
    return out;
  }, []);
  const railings = useMemo(() => [{ p: [0, 0.6, zMax] as [number, number, number], s: [W, 1.2, 0.18] as [number, number, number] }, { p: [xMax, 0.6, 0] as [number, number, number], s: [0.18, 1.2, D] as [number, number, number] }], []);
  return (
    <>
      <BoxInstances items={columns} material={M.steel} />
      <BoxInstances items={truss} material={M.steelLight} />
      <BoxInstances items={railings} material={M.wallDark} />
    </>
  );
}

function Shell() {
  const roofMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#dfe5ea', roughness: 0.8, side: THREE.BackSide }), []);
  const cutawayWall = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e1e6ea', roughness: 0.85 }), []);
  const slope = Math.atan2(ridge - eave, D / 2);
  const len = Math.hypot(ridge - eave, D / 2);
  const panelLines = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let y = 2; y < eave; y += 1.6) out.push({ p: [0, y, zMin + 0.08], s: [W, 0.05, 0.02] }, { p: [xMin + 0.08, y, 0], s: [0.02, 0.05, D] });
    return out;
  }, []);
  const windows = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let x = xMin + 6; x < xMax; x += 12) out.push({ p: [x, eave - 2.2, zMin + 0.12], s: [8, 1.6, 0.05] });
    for (let z = zMin + 6; z < zMax; z += 12) out.push({ p: [xMin + 0.12, eave - 2.2, z], s: [0.05, 1.6, 8] });
    return out;
  }, []);
  const skylights = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; r: [number, number, number] }[] = [];
    for (let x = xMin + 6; x < xMax; x += 12) {
      for (const side of [-1, 1]) {
        const z = side * 9;
        const y = ridge - (9 / (D / 2)) * (ridge - eave) - 0.05;
        out.push({ p: [x, y, z], s: [9, 0.06, 5], r: [side * slope, 0, 0] });
      }
    }
    return out;
  }, [slope]);
  return (
    <group>
      {/* North and west walls: double-sided backdrop */}
      <mesh position={[0, eave / 2, zMin]} receiveShadow>
        <boxGeometry args={[W, eave, 0.3]} />
        <primitive object={M.wall} attach="material" />
      </mesh>
      <mesh position={[xMin, eave / 2, 0]} receiveShadow>
        <boxGeometry args={[0.3, eave, D]} />
        <primitive object={M.wall} attach="material" />
      </mesh>
      {/* South and east walls: visible from inside only (cutaway "dollhouse" view) */}
      <mesh position={[0, eave / 2, zMax]} rotation={[0, Math.PI, 0]} material={cutawayWall}>
        <planeGeometry args={[W, eave]} />
      </mesh>
      <mesh position={[xMax, eave / 2, 0]} rotation={[0, -Math.PI / 2, 0]} material={cutawayWall}>
        <planeGeometry args={[D, eave]} />
      </mesh>
      {/* Roof panels: back-faces only → invisible from above, a ceiling from inside */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, (eave + ridge) / 2 + 0.35, (side * D) / 4]} rotation={[side * slope - Math.PI / 2, 0, 0]} material={roofMat}>
          <planeGeometry args={[W, len]} />
        </mesh>
      ))}
      <BoxInstances items={panelLines} material={M.wallDark} castShadow={false} />
      <BoxInstances items={windows} material={M.skylight} castShadow={false} />
      <BoxInstances items={skylights} material={M.skylight} castShadow={false} />
    </group>
  );
}

function Fans() {
  const ref = useRef<THREE.Group>(null);
  const fans = useMemo(() => [-36, -12, 12, 36].flatMap((x) => [-20, 20].map((z) => [x, z] as const)), []);
  useFrame((_, dt) => ref.current?.children.forEach((c, i) => (c.children[1].rotation.y += dt * (0.6 + (i % 3) * 0.1))));
  return (
    <group ref={ref}>
      {fans.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, eave - 1.2, z]}>
          <mesh material={M.graphite}>
            <cylinderGeometry args={[0.35, 0.35, 0.5, 16]} />
          </mesh>
          <group position={[0, -0.25, 0]}>
            {[0, 1, 2, 3, 4].map((b) => (
              <mesh key={b} rotation={[0, (b / 5) * Math.PI * 2, 0.04]} position={[Math.cos((b / 5) * Math.PI * 2) * 1.9, 0, -Math.sin((b / 5) * Math.PI * 2) * 1.9]} material={M.steelLight}>
                <boxGeometry args={[3.6, 0.04, 0.42]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  );
}

function FloorMarkings() {
  const lines = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const rect = (x0: number, z0: number, x1: number, z1: number) => {
      out.push({ p: [(x0 + x1) / 2, 0.012, z0], s: [x1 - x0, 0.01, 0.14] }, { p: [(x0 + x1) / 2, 0.012, z1], s: [x1 - x0, 0.01, 0.14] });
      out.push({ p: [x0, 0.012, (z0 + z1) / 2], s: [0.14, 0.01, z1 - z0] }, { p: [x1, 0.012, (z0 + z1) / 2], s: [0.14, 0.01, z1 - z0] });
    };
    rect(-30, -3, 32, 7); // assembly line
    rect(-30, -17, -6, -8); // pack station
    rect(-57, -33, -33, -9); // store
    rect(-58, 11, 34, 34); // finished goods
    rect(-30, -35, -6, -27); // dock area
    // walkway dashes
    for (let x = -56; x < 40; x += 3) out.push({ p: [x, 0.012, 9.2], s: [1.6, 0.01, 0.16] });
    for (let x = -28; x < 40; x += 3) out.push({ p: [x, 0.012, -20], s: [1.6, 0.01, 0.16] });
    return out;
  }, []);
  return <BoxInstances items={lines} material={M.safety} castShadow={false} />;
}

function Exterior() {
  const roadLines = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let x = -40; x < 120; x += 6) out.push({ p: [x, 0.02, -60], s: [3, 0.01, 0.18] });
    for (let z = -100; z < 50; z += 6) out.push({ p: [71, 0.02, z], s: [0.18, 0.01, 3] });
    return out;
  }, []);
  const trees = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let x = -70; x <= 62; x += 9) out.push({ p: [x, 3, 48], s: [2.6, 6, 2.6] });
    for (let z = -30; z <= 40; z += 9) out.push({ p: [-74, 3, z], s: [2.6, 6, 2.6] });
    return out;
  }, []);
  const trunks = useMemo(() => trees.map((t) => ({ p: [t.p[0], 0.8, t.p[2]] as [number, number, number], s: [0.35, 1.6, 0.35] as [number, number, number] })), [trees]);
  const treeGeo = useMemo(() => new THREE.ConeGeometry(0.5, 1, 7), []);
  const treeRef = useRef<THREE.InstancedMesh>(null);
  const treeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f6b4a', roughness: 0.9, flatShading: true }), []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    trees.forEach((t, i) => {
      o.position.set(t.p[0], t.p[1] + 1.2, t.p[2]);
      o.scale.set(...t.s);
      o.updateMatrix();
      treeRef.current!.setMatrixAt(i, o.matrix);
    });
    treeRef.current!.instanceMatrix.needsUpdate = true;
  }, [trees]);
  const sign = useMemo(() => textTexture([{ text: 'VOLTRIDE MOBILITY', size: 92, color: '#0f1722', weight: 800 }, { text: 'PLANT 1000 · PUNE EV PLANT', size: 46, color: '#14b8a6', weight: 700 }], 1024, 300, '#f4f7f9'), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20, -0.03, -10]} receiveShadow material={M.asphalt}>
        <planeGeometry args={[2400, 2400]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10, -0.015, -55]} receiveShadow material={M.concrete}>
        <planeGeometry args={[110, 38]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-20, -0.02, 52]} material={M.grass}>
        <planeGeometry args={[140, 22]} />
      </mesh>
      <BoxInstances items={roadLines} material={M.white} castShadow={false} />
      <instancedMesh ref={treeRef} args={[treeGeo, treeMat, trees.length]} castShadow />
      <BoxInstances items={trunks} material={M.pallet} />
      {/* Gate booth, barrier and sign totem */}
      <group position={[34, 0, -86]}>
        <mesh position={[0, 1.4, -4]} castShadow material={M.white}><boxGeometry args={[3, 2.8, 3]} /></mesh>
        <mesh position={[0, 2.95, -4]} material={M.steel}><boxGeometry args={[3.6, 0.2, 3.6]} /></mesh>
        <mesh position={[-5, 1.1, 0]} material={M.red}><boxGeometry args={[9, 0.14, 0.14]} /></mesh>
        <mesh position={[-9.6, 0.6, 0]} material={M.graphite}><boxGeometry args={[0.4, 1.2, 0.4]} /></mesh>
        <group position={[8, 0, -2]}>
          <mesh position={[0, 2.4, 0]} castShadow material={M.graphite}><boxGeometry args={[7.4, 4.8, 0.5]} /></mesh>
          <mesh position={[0, 2.6, 0.26]}><planeGeometry args={[7, 2.05]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
        </group>
      </group>
      {/* Weighbridge */}
      <group position={[10, 0, -64]}>
        <mesh position={[0, 0.06, 0]} receiveShadow material={M.steelLight}><boxGeometry args={[4, 0.12, 16]} /></mesh>
        <mesh position={[3.2, 1.6, 6]} material={M.graphite}><boxGeometry args={[0.3, 3.2, 0.3]} /></mesh>
        <mesh position={[3.2, 3.1, 6]} material={M.darkPanel}><boxGeometry args={[1.6, 0.8, 0.2]} /></mesh>
      </group>
      {/* Dock apron canopy */}
      <mesh position={[-18, 6.4, -39]} castShadow material={M.steel}><boxGeometry args={[28, 0.3, 6]} /></mesh>
    </group>
  );
}

function SkyBeams() {
  const tex = useMemo(() => gradientTexture(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff6e5', side: THREE.DoubleSide, toneMapped: false }), [tex]);
  const beams = useMemo(() => [-42, -18, 6, 30].flatMap((x) => [-9, 9].map((z) => [x, z] as const)), []);
  return (
    <group>
      {beams.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x + 3, 7, z * 0.85]} rotation={[0, 0, -0.32]} material={mat}>
          <planeGeometry args={[7, 14]} />
        </mesh>
      ))}
    </group>
  );
}

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { top: { value: new THREE.Color('#284868') }, horizon: { value: new THREE.Color('#b4c4d2') }, bottom: { value: new THREE.Color('#6f7d8a') } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.55)) : mix(horizon, bottom, pow(-h, 0.5)); gl_FragColor = vec4(c, 1.0); }',
      }),
    [],
  );
  return (
    <mesh material={mat} scale={900}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  );
}

export function Factory({ quality }: { quality: Quality }) {
  const reflect = quality === 'high' || quality === 'ultra';
  return (
    <group>
      <Sky />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        {reflect ? (
          <MeshReflectorMaterial resolution={quality === 'ultra' ? 1024 : 512} blur={[300, 80]} mixBlur={1} mixStrength={0.55} mirror={0} roughness={0.55} depthScale={0.4} minDepthThreshold={0.6} maxDepthThreshold={1.2} color="#d3d9df" metalness={0.05} />
        ) : (
          <primitive object={M.floor} attach="material" />
        )}
      </mesh>
      <FloorMarkings />
      <Structure />
      <Shell />
      <Fans />
      {quality !== 'low' && <SkyBeams />}
      <Exterior />
    </group>
  );
}

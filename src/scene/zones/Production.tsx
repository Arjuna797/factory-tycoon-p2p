import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { M } from '../materials';
import { BoxInstances } from '../Factory';
import { scooterGeometries, workerGeometries } from '../actors/models';
import { useGame } from '@/state/gameStore';
import { scenePalette } from '@/config/palette';
import type { Quality } from '@/state/settingsStore';

const scooterGeo = scooterGeometries();
const workerGeo = workerGeometries();
const LINE_Z = 2;
const LINE_X0 = -26;
const LINE_X1 = 30;

/** Instanced scooters: painted body (per-instance colour), graphite trim, emissive lights. */
function ScooterInstances({ transforms, count, colors, animate }: { transforms: THREE.Matrix4[]; count: number; colors: THREE.Color[]; animate?: (mesh: THREE.InstancedMesh[], t: number, dt: number) => void }) {
  const body = useRef<THREE.InstancedMesh>(null);
  const trim = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.25 }), []);
  useLayoutEffect(() => {
    const meshes = [body.current!, trim.current!, lights.current!];
    transforms.forEach((m, i) => meshes.forEach((mesh) => mesh.setMatrixAt(i, m)));
    colors.forEach((c, i) => body.current!.setColorAt(i, c));
    meshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      m.count = Math.min(count, transforms.length);
    });
    if (body.current!.instanceColor) body.current!.instanceColor.needsUpdate = true;
  }, [transforms, colors, count]);
  useFrame((s, dt) => animate?.([body.current!, trim.current!, lights.current!], s.clock.elapsedTime, dt));
  return (
    <>
      <instancedMesh ref={body} args={[scooterGeo.body, bodyMat, transforms.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={trim} args={[scooterGeo.trim, M.graphite, transforms.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={lights} args={[scooterGeo.lights, M.whiteGlow, transforms.length]} frustumCulled={false} />
    </>
  );
}

const maxFg: Record<Quality, number> = { low: 120, medium: 240, high: 360, ultra: 480 };

function FinishedGoods({ quality }: { quality: Quality }) {
  const fg = useGame((s) => s.game?.stock.filter((r) => r.material === 'FG-3001').reduce((a, r) => a + r.qty, 0) ?? 320);
  const { transforms, colors } = useMemo(() => {
    const t: THREE.Matrix4[] = [];
    const c: THREE.Color[] = [];
    const teal = new THREE.Color(scenePalette.scooterTeal);
    const pearl = new THREE.Color(scenePalette.scooterPearl);
    const graphite = new THREE.Color('#3b4249');
    const o = new THREE.Object3D();
    const rows = [14.2, 17.6, 21, 24.4, 27.8, 31.2];
    for (let i = 0; i < maxFg.ultra; i++) {
      const r = rows[Math.floor(i / 80) % rows.length];
      const k = i % 80;
      o.position.set(-55 + k * 1.05, 0, r);
      o.rotation.set(0, Math.PI / 2 + ((i * 7) % 3) * 0.004, 0);
      o.updateMatrix();
      t.push(o.matrix.clone());
      const row = Math.floor(i / 80);
      c.push(row % 3 === 2 ? (k % 9 === 0 ? graphite : pearl) : row % 3 === 0 ? teal : k % 4 === 0 ? teal : pearl);
    }
    return { transforms: t, colors: c };
  }, []);
  return <ScooterInstances transforms={transforms} colors={colors} count={Math.min(fg, maxFg[quality])} />;
}

function AssemblyLine() {
  const stopped = useGame((s) => !!s.game?.production.lineStopped);
  const running = useGame((s) => (s.game ? s.game.production.running : true));
  const speed = useRef(0.55);
  const offset = useRef(0);
  const items = useMemo(() => {
    const frame: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const len = LINE_X1 - LINE_X0;
    frame.push({ p: [(LINE_X0 + LINE_X1) / 2, 0.32, LINE_Z], s: [len, 0.5, 2.1] });
    for (let x = LINE_X0; x <= LINE_X1; x += 4) for (const dz of [-1, 1]) frame.push({ p: [x, 0.18, LINE_Z + dz], s: [0.14, 0.36, 0.14] });
    // overhead rail with posts
    const rail: { p: [number, number, number]; s: [number, number, number] }[] = [{ p: [(LINE_X0 + LINE_X1) / 2, 5.3, LINE_Z - 1.6], s: [len, 0.25, 0.25] }, { p: [(LINE_X0 + LINE_X1) / 2, 5.3, LINE_Z + 1.6], s: [len, 0.25, 0.25] }];
    for (let x = LINE_X0; x <= LINE_X1; x += 8) for (const dz of [-1.6, 1.6]) rail.push({ p: [x, 2.65, LINE_Z + dz], s: [0.18, 5.3, 0.18] });
    const guards = [-1.08, 1.08].map((dz) => ({ p: [(LINE_X0 + LINE_X1) / 2, 0.62, LINE_Z + dz] as [number, number, number], s: [len, 0.1, 0.06] as [number, number, number] }));
    return { frame, rail, guards };
  }, []);
  const belt = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 8;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#23292f';
    ctx.fillRect(0, 0, 64, 8);
    ctx.fillStyle = '#2f373e';
    for (let i = 0; i < 64; i += 8) ctx.fillRect(i, 0, 3, 8);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(70, 1);
    return t;
  }, []);
  const stations = [-20, -12, -4, 4, 12, 20, 28];
  const balancers = useRef<THREE.Group>(null);
  const chassis = useMemo(() => {
    const t: THREE.Matrix4[] = [];
    const c: THREE.Color[] = [];
    for (let i = 0; i < 12; i++) {
      t.push(new THREE.Matrix4());
      c.push(new THREE.Color(i % 3 === 0 ? scenePalette.scooterPearl : scenePalette.scooterTeal));
    }
    return { t, c };
  }, []);
  const sparks = useRef<THREE.Points>(null);
  const sparkGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(40 * 3), 3));
    return g;
  }, []);
  const andonG = useRef<THREE.Mesh>(null);
  const andonR = useRef<THREE.Mesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  const animate = (meshes: THREE.InstancedMesh[], t: number, dt: number) => {
    const target = running && !stopped ? 0.55 : 0;
    speed.current += (target - speed.current) * Math.min(1, dt * 0.8);
    offset.current += speed.current * dt;
    belt.offset.x -= speed.current * dt * 0.02;
    const len = LINE_X1 - LINE_X0;
    for (let i = 0; i < 12; i++) {
      const x = LINE_X0 + ((i * (len / 12) + offset.current) % len);
      o.position.set(x, 0.58, LINE_Z);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(0.92);
      o.updateMatrix();
      meshes.forEach((m) => m.setMatrixAt(i, o.matrix));
    }
    meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    balancers.current?.children.forEach((b, i) => (b.rotation.z = Math.sin(t * 0.9 + i * 1.3) * 0.08 * (speed.current / 0.55 + 0.2)));
    if (sparks.current) {
      const pos = sparkGeo.attributes.position as THREE.BufferAttribute;
      const phase = (t * 1.4) % 1;
      const on = speed.current > 0.2 && phase < 0.35;
      for (let i = 0; i < 40; i++) {
        const a = i * 2.39996;
        const r = phase * (0.6 + (i % 5) * 0.12);
        pos.setXYZ(i, 4 + Math.cos(a) * r, 1.3 + Math.sin(a * 0.7) * r * 0.5 - phase * phase * 1.2, LINE_Z - 0.6 + Math.sin(a) * r);
      }
      pos.needsUpdate = true;
      sparks.current.visible = on;
    }
    if (andonG.current && andonR.current) {
      const blink = Math.sin(t * 8) > 0;
      andonR.current.material = stopped && blink ? M.redGlow : M.red;
      andonG.current.material = stopped ? M.graphite : M.greenGlow;
    }
  };
  return (
    <group>
      <BoxInstances items={items.frame} material={M.graphite} />
      <mesh position={[(LINE_X0 + LINE_X1) / 2, 0.58, LINE_Z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[LINE_X1 - LINE_X0, 1.9]} />
        <meshStandardMaterial map={belt} roughness={0.8} />
      </mesh>
      <BoxInstances items={items.guards} material={M.lime} />
      <BoxInstances items={items.rail} material={M.steel} />
      <group ref={balancers}>
        {stations.map((x) => (
          <group key={x} position={[x, 5.15, LINE_Z - 0.6]}>
            <mesh position={[0, -0.35, 0]} material={M.lime}><cylinderGeometry args={[0.16, 0.16, 0.5, 14]} /></mesh>
            <mesh position={[0, -1.6, 0]} material={M.graphite}><cylinderGeometry args={[0.012, 0.012, 2.1, 4]} /></mesh>
            <mesh position={[0, -2.75, 0]} material={M.chrome}><boxGeometry args={[0.12, 0.3, 0.12]} /></mesh>
          </group>
        ))}
      </group>
      <ScooterInstances transforms={chassis.t} colors={chassis.c} count={12} animate={animate} />
      <points ref={sparks} geometry={sparkGeo}>
        <pointsMaterial color="#ffd27a" size={0.08} transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </points>
      {[LINE_X0 - 1.5, LINE_X1 + 1.5].map((x, i) => (
        <group key={x} position={[x, 0, LINE_Z - 1.4]}>
          <mesh position={[0, 1.4, 0]} material={M.graphite}><cylinderGeometry args={[0.05, 0.05, 2.8, 8]} /></mesh>
          <mesh ref={i === 0 ? andonR : undefined} position={[0, 3.25, 0]} material={M.red}><cylinderGeometry args={[0.16, 0.16, 0.3, 16]} /></mesh>
          <mesh position={[0, 2.95, 0]} material={M.amberGlow}><cylinderGeometry args={[0.16, 0.16, 0.3, 16]} /></mesh>
          <mesh ref={i === 0 ? andonG : undefined} position={[0, 2.65, 0]} material={M.greenGlow}><cylinderGeometry args={[0.16, 0.16, 0.3, 16]} /></mesh>
        </group>
      ))}
    </group>
  );
}

function PackStation() {
  const wip = useGame((s) => s.game?.production.packWip ?? 0);
  const running = useGame((s) => (s.game ? s.game.production.running : true));
  const arm = useRef<THREE.Group>(null);
  const benches = useMemo(() => [-24, -18, -12].map((x) => ({ p: [x, 0.45, -12.5] as [number, number, number], s: [4, 0.9, 1.6] as [number, number, number] })), []);
  const trays = useMemo(() => [-24, -18, -12].flatMap((x) => [-1, 0, 1].map((k) => ({ p: [x + k * 1.2, 0.95, -12.5] as [number, number, number], s: [1, 0.1, 1.1] as [number, number, number] }))), []);
  const packs = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ p: [-9 + (i % 4) * 0.75, 0.35 + Math.floor(i / 4) * 0.45, -15.5] as [number, number, number], s: [0.62, 0.4, 0.9] as [number, number, number] })), []);
  const packMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1f2a36', emissive: '#14b8a6', emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.4 }), []);
  useFrame((s) => {
    if (!arm.current || !running) return;
    const t = s.clock.elapsedTime;
    arm.current.rotation.y = Math.sin(t * 0.7) * 1.1;
    arm.current.children[1].rotation.z = -0.6 + Math.sin(t * 1.4) * 0.35;
  });
  return (
    <group>
      <BoxInstances items={benches} material={M.desk} />
      <BoxInstances items={trays} material={M.darkPanel} />
      <BoxInstances items={packs.slice(0, Math.min(16, Math.max(1, wip + 2)))} material={packMat} />
      <group position={[-15, 0, -15.2]}>
        <mesh position={[0, 0.4, 0]} material={M.graphite}><cylinderGeometry args={[0.45, 0.55, 0.8, 18]} /></mesh>
        <group ref={arm} position={[0, 0.8, 0]}>
          <mesh position={[0, 0.7, 0]} material={M.lime}><boxGeometry args={[0.32, 1.4, 0.32]} /></mesh>
          <group position={[0, 1.4, 0]}>
            <mesh position={[0.8, 0, 0]} material={M.white}><boxGeometry args={[1.6, 0.26, 0.26]} /></mesh>
            <mesh position={[1.6, -0.2, 0]} material={M.tealGlow}><sphereGeometry args={[0.1, 12, 10]} /></mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

const workerSpots: [number, number, number][] = [
  [-20, LINE_Z + 1.9, Math.PI], [-12, LINE_Z - 1.9, 0], [-4, LINE_Z + 1.9, Math.PI], [4, LINE_Z - 1.9, 0], [12, LINE_Z + 1.9, Math.PI], [20, LINE_Z - 1.9, 0], [28, LINE_Z + 1.9, Math.PI],
  [-24, -11.2, Math.PI], [-18, -11.2, Math.PI], [-12, -11.2, Math.PI], [3, -24, 0.4], [6, -29, 2.4], [-45, -6, 1.2], [-20, -30, 0.2], [-14, 10.5, 2.8], [52, 15.5, 2], [48, -15, 1.1], [56, -27, 0.5], [54.5, 1.2, -1.57], [55.6, 25, 2.4],
];

function Workers() {
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    workerSpots.forEach(([x, z, ry], i) => {
      const y = x > 40 && Math.abs(z) > 10 ? 5 : 0;
      o.position.set(x, y + Math.abs(Math.sin(t * 1.2 + i)) * 0.015, z);
      o.rotation.set(0, ry + Math.sin(t * 0.5 + i * 2) * 0.25, Math.sin(t * 1.6 + i) * 0.02);
      o.updateMatrix();
      refs.forEach((r) => r.current?.setMatrixAt(i, o.matrix));
    });
    refs.forEach((r) => r.current && (r.current.instanceMatrix.needsUpdate = true));
  });
  const n = workerSpots.length;
  return (
    <>
      <instancedMesh ref={refs[0]} args={[workerGeo.body, M.workerBody, n]} castShadow frustumCulled={false} />
      <instancedMesh ref={refs[1]} args={[workerGeo.head, M.skin, n]} frustumCulled={false} />
      <instancedMesh ref={refs[2]} args={[workerGeo.helmet, M.helmet, n]} castShadow frustumCulled={false} />
      <instancedMesh ref={refs[3]} args={[workerGeo.vest, M.vest, n]} frustumCulled={false} />
    </>
  );
}

function Agvs() {
  const group = useRef<THREE.Group>(null);
  const path = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(-28, 0, -5.5), new THREE.Vector3(34, 0, -5.5), new THREE.Vector3(36, 0, 2), new THREE.Vector3(34, 0, 9.6), new THREE.Vector3(-28, 0, 9.6), new THREE.Vector3(-31, 0, 2)], true, 'catmullrom', 0.2), []);
  const pathLine = useMemo(() => {
    const pts = path.getSpacedPoints(160);
    return pts.slice(0, -1).map((p, i) => {
      const q = pts[i + 1];
      return { p: [(p.x + q.x) / 2, 0.011, (p.z + q.z) / 2] as [number, number, number], s: [p.distanceTo(q) + 0.05, 0.01, 0.1] as [number, number, number], r: [0, -Math.atan2(q.z - p.z, q.x - p.x), 0] as [number, number, number] };
    });
  }, [path]);
  useFrame((s) => {
    group.current?.children.forEach((c, i) => {
      const u = ((s.clock.elapsedTime * 0.012 + i / 3) % 1 + 1) % 1;
      const p = path.getPointAt(u);
      const tng = path.getTangentAt(u);
      c.position.set(p.x, 0, p.z);
      c.rotation.y = -Math.atan2(tng.z, tng.x);
    });
  });
  return (
    <>
      <BoxInstances items={pathLine} material={M.safety} castShadow={false} />
      <group ref={group}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <mesh position={[0, 0.2, 0]} material={M.pearl} castShadow><boxGeometry args={[1.4, 0.32, 0.9]} /></mesh>
            <mesh position={[0, 0.37, 0]} material={M.tealGlow}><boxGeometry args={[1.42, 0.03, 0.92]} /></mesh>
            <mesh position={[0, 0.62, 0]} material={i === 1 ? M.cardboard : M.graphite} castShadow><boxGeometry args={[0.9, 0.5, 0.7]} /></mesh>
          </group>
        ))}
      </group>
    </>
  );
}

export function Production({ quality }: { quality: Quality }) {
  return (
    <group>
      <AssemblyLine />
      <PackStation />
      <FinishedGoods quality={quality} />
      <Workers />
      <Agvs />
    </group>
  );
}

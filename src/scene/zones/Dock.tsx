import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { M, glowMaterial } from '../materials';
import { BoxInstances, textTexture } from '../Factory';
import { useGame } from '@/state/gameStore';
import { eventBus } from '@/state/eventBus';
import type { GameState } from '@/domain/documents/types';

type Phase = 'away' | 'arrive' | 'weigh' | 'reverse' | 'docked' | 'unload' | 'leave';
const V = (x: number, z: number) => new THREE.Vector3(x, 0, z);

function headingOf(t: THREE.Vector3) {
  return -Math.atan2(t.z, t.x);
}

/** Box truck: cab + body, wheels, reverse lights and a cab beacon. Local forward = +X. */
function TruckModel({ variant, cargo }: { variant: 'main' | 'jit'; cargo: 'none' | 'goods' | 'return' }) {
  const len = variant === 'main' ? 7.2 : 4.6;
  const beacon = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => beacon.current && (beacon.current.rotation.y += dt * 6));
  return (
    <group>
      <mesh position={[len / 2 + 1.2, 1.45, 0]} castShadow material={variant === 'main' ? M.truckCab : M.truckJit}><boxGeometry args={[2.2, 2.3, 2.4]} /></mesh>
      <mesh position={[len / 2 + 2.32, 1.9, 0]} material={M.darkPanel}><boxGeometry args={[0.04, 0.9, 2.1]} /></mesh>
      <mesh position={[0, 2.05, 0]} castShadow material={M.truckBox}><boxGeometry args={[len, 2.9, 2.5]} /></mesh>
      <mesh position={[0, 0.55, 0]} material={M.graphite}><boxGeometry args={[len + 2.4, 0.35, 1.9]} /></mesh>
      {[-len / 2 + 0.8, -len / 2 + 2.1, len / 2 + 1.4].flatMap((x) => [-1.05, 1.05].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.5, z]} rotation={[Math.PI / 2, 0, 0]} material={M.rubber}><cylinderGeometry args={[0.5, 0.5, 0.35, 16]} /></mesh>
      )))}
      <mesh position={[-len / 2 - 0.02, 0.9, 0.95]} material={M.whiteGlow}><boxGeometry args={[0.04, 0.16, 0.3]} /></mesh>
      <mesh position={[-len / 2 - 0.02, 0.9, -0.95]} material={M.whiteGlow}><boxGeometry args={[0.04, 0.16, 0.3]} /></mesh>
      <mesh ref={beacon} position={[len / 2 + 1.2, 2.72, 0]} material={M.amberGlow}><cylinderGeometry args={[0.13, 0.15, 0.22, 10]} /></mesh>
      {cargo !== 'none' && (
        <mesh position={[-len / 2 + 1, 1.3, 0]} material={cargo === 'return' ? M.redGlow : M.cardboard}><boxGeometry args={[1.2, 1.2, 1.1]} /></mesh>
      )}
    </group>
  );
}

function hasTruckAtGate(g: GameState | null, variant: 'main' | 'jit') {
  if (!g) return false;
  if (variant === 'jit') return g.scheduleLines.some((l) => l.arrived && l.grQty < l.qty);
  return g.shipments.some((s) => s.stage === 'gate' && (s.kind === 'import' || s.kind === 'domestic'));
}

function Truck({ doorX, variant, onDock }: { doorX: number; variant: 'main' | 'jit'; onDock: (docked: boolean) => void }) {
  const needed = useGame((s) => hasTruckAtGate(s.game, variant));
  const group = useRef<THREE.Group>(null);
  const phase = useRef<Phase>('away');
  const t = useRef(0);
  const first = useRef(true);
  const returnTrip = useRef(false);
  const mode = useRef<'delivery' | 'return'>('delivery');
  const [cargo, setCargo] = useState<'none' | 'goods' | 'return'>('goods');
  const [weight, setWeight] = useState(0);
  const paths = useMemo(() => {
    const approach = new THREE.CatmullRomCurve3([V(118, -94), V(60, -92), V(34, -88), V(14, -78), V(10, -64)]);
    const toDockLane = new THREE.CatmullRomCurve3([V(10, -64), V(8, -57), V(-2, -55), V(doorX - 12, -54.5)]);
    const reverse = new THREE.CatmullRomCurve3([V(doorX - 12, -54.5), V(doorX - 6, -52.5), V(doorX - 1.2, -47.5), V(doorX, -40.6)]);
    const leave = new THREE.CatmullRomCurve3([V(doorX, -40.6), V(doorX + 0.5, -50), V(doorX + 12, -58), V(30, -66), V(60, -90), V(122, -96)]);
    return { approach, toDockLane, reverse, leave };
  }, [doorX]);
  useEffect(() => {
    const off = eventBus.on((e) => {
      if (variant === 'main' && e.type === 'ReturnDelivery') returnTrip.current = true;
    });
    return off;
  }, [variant]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (needed) {
        phase.current = 'docked';
        onDock(true);
      }
      return;
    }
    if (needed && (phase.current === 'away' || phase.current === 'leave')) {
      phase.current = 'arrive';
      mode.current = 'delivery';
      t.current = 0;
      setCargo('goods');
    }
    if (!needed && phase.current === 'docked') {
      phase.current = 'unload';
      t.current = 0;
    }
  }, [needed]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dtRaw) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(dtRaw, 0.05);
    t.current += dt;
    const place = (curve: THREE.CatmullRomCurve3, u: number, backwards = false) => {
      const k = THREE.MathUtils.clamp(u, 0, 1);
      const p = curve.getPointAt(k);
      const tg = curve.getTangentAt(k);
      g.position.set(p.x, 0, p.z);
      const h = headingOf(tg) + (backwards ? Math.PI : 0);
      g.rotation.y = h;
    };
    const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
    switch (phase.current) {
      case 'away':
        if (returnTrip.current && variant === 'main') {
          returnTrip.current = false;
          mode.current = 'return';
          setCargo('none');
          phase.current = 'arrive';
          t.current = 0;
        }
        g.visible = false;
        break;
      case 'arrive':
        g.visible = true;
        place(paths.approach, ease(t.current / 6));
        if (t.current >= 6) {
          phase.current = 'weigh';
          t.current = 0;
          setWeight(variant === 'main' ? 24860 : 9420);
        }
        break;
      case 'weigh':
        place(paths.approach, 1);
        if (t.current >= 1.8) {
          setWeight(0);
          phase.current = 'reverse';
          t.current = 0;
        }
        break;
      case 'reverse': {
        const k = t.current / 7;
        if (k < 0.45) place(paths.toDockLane, ease(k / 0.45));
        else place(paths.reverse, ease((k - 0.45) / 0.55), true);
        if (k >= 1) {
          phase.current = 'docked';
          t.current = 0;
          onDock(true);
        }
        break;
      }
      case 'docked':
        place(paths.reverse, 1, true);
        if (mode.current === 'return' || !needed) {
          phase.current = 'unload';
          t.current = 0;
        }
        break;
      case 'unload':
        place(paths.reverse, 1, true);
        if (t.current > 1.5) setCargo(mode.current === 'return' ? 'return' : 'none');
        if (t.current >= 4.5) {
          phase.current = 'leave';
          t.current = 0;
          onDock(false);
        }
        break;
      case 'leave':
        place(paths.leave, ease(t.current / 7));
        if (t.current >= 7) {
          phase.current = 'away';
          g.visible = false;
        }
        break;
    }
  });
  return (
    <>
      <group ref={group} visible={false}>
        <TruckModel variant={variant} cargo={cargo} />
      </group>
      {variant === 'main' && weight > 0 && (
        <Html position={[13.2, 3.6, -58]} center zIndexRange={[3, 0]}>
          <div className="counter-label" style={{ borderColor: weight ? 'rgba(20,184,166,0.8)' : undefined }}>⚖ {weight.toLocaleString('en-IN')} kg</div>
        </Html>
      )}
    </>
  );
}

function Forklift({ active }: { active: boolean }) {
  const g = useRef<THREE.Group>(null);
  const forks = useRef<THREE.Group>(null);
  const path = useMemo(() => new THREE.CatmullRomCurve3([V(-18, -33.5), V(-22, -28), V(-30, -22), V(-36, -21)]), []);
  useFrame((s) => {
    if (!g.current) return;
    if (!active) {
      g.current.position.set(-30, 0, -27);
      g.current.rotation.y = 0.6;
      return;
    }
    const cyc = (s.clock.elapsedTime * 0.35) % 2;
    const u = cyc < 1 ? cyc : 2 - cyc;
    const p = path.getPointAt(u);
    const tg = path.getTangentAt(u);
    g.current.position.set(p.x, 0, p.z);
    g.current.rotation.y = headingOf(tg) + (cyc < 1 ? 0 : Math.PI);
    if (forks.current) forks.current.position.y = cyc < 1 ? 0.5 : 0.25;
  });
  return (
    <group ref={g}>
      <mesh position={[0, 0.75, 0]} castShadow material={M.safety}><boxGeometry args={[1.8, 1.0, 1.1]} /></mesh>
      <mesh position={[-0.3, 1.7, 0]} material={M.graphite}><boxGeometry args={[0.9, 0.08, 1.1]} /></mesh>
      {[-0.4, 0.4].flatMap((z) => [-0.55, 0.55].map((x) => <mesh key={`${x}${z}`} position={[x, 0.3, z * 1.25]} rotation={[Math.PI / 2, 0, 0]} material={M.rubber}><cylinderGeometry args={[0.3, 0.3, 0.2, 12]} /></mesh>))}
      <mesh position={[1.0, 1.6, 0]} material={M.graphite}><boxGeometry args={[0.12, 3, 0.9]} /></mesh>
      <group ref={forks} position={[1.5, 0.3, 0]}>
        <mesh material={M.chrome}><boxGeometry args={[1.1, 0.06, 0.8]} /></mesh>
        <mesh position={[0, 0.55, 0]} visible={active} material={M.cardboard}><boxGeometry args={[1.0, 1.0, 0.9]} /></mesh>
      </group>
    </group>
  );
}

function DockDoors({ open }: { open: number[] }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const doors = [-26, -18, -10];
  useFrame((_, dt) => {
    doors.forEach((_, i) => {
      const m = refs.current[i];
      if (!m) return;
      const target = open.includes(i) ? 6.4 : 2.4;
      m.position.y += (target - m.position.y) * Math.min(1, dt * 1.6);
    });
  });
  const frames = useMemo(() => doors.flatMap((x) => [{ p: [x - 2.4, 2.5, -36.3] as [number, number, number], s: [0.3, 5, 0.5] as [number, number, number] }, { p: [x + 2.4, 2.5, -36.3] as [number, number, number], s: [0.3, 5, 0.5] as [number, number, number] }, { p: [x, 5.1, -36.3] as [number, number, number], s: [5.1, 0.3, 0.5] as [number, number, number] }, { p: [x, 0.6, -37.6] as [number, number, number], s: [3.4, 1.2, 2.4] as [number, number, number] }]), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <BoxInstances items={frames} material={M.graphite} />
      {doors.map((x, i) => (
        <mesh key={x} ref={(el) => { refs.current[i] = el; }} position={[x, 2.4, -36.45]} material={M.steelLight}><boxGeometry args={[4.5, 4.8, 0.12]} /></mesh>
      ))}
      {doors.map((x, i) => (
        <mesh key={`l${x}`} position={[x, 5.5, -36.7]} material={open.includes(i) ? M.greenGlow : M.redGlow}><boxGeometry args={[0.5, 0.18, 0.1]} /></mesh>
      ))}
    </group>
  );
}

function QualityLab() {
  const openLot = useGame((s) => !!s.game?.inspLots.some((l) => !l.decision));
  const scan = useRef<THREE.Mesh>(null);
  const pulse = useRef<THREE.Mesh>(null);
  const scanUntil = useRef(0);
  const pulseState = useRef<{ until: number; color: string }>({ until: 0, color: '#2bb673' });
  const pulseMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#2bb673', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), []);
  useEffect(
    () =>
      eventBus.on((e) => {
        const now = performance.now() / 1000;
        if (e.type === 'InspectionResults') scanUntil.current = now + 5;
        if (e.type === 'UsageDecision') pulseState.current = { until: now + 2.4, color: e.rejected > 0 ? '#e5484d' : '#2bb673' };
      }),
    [],
  );
  useFrame(() => {
    const now = performance.now() / 1000;
    if (scan.current) {
      scan.current.visible = now < scanUntil.current;
      scan.current.position.x = 3 + Math.sin(now * 2.2) * 1.1;
    }
    if (pulse.current) {
      const left = pulseState.current.until - now;
      pulse.current.visible = left > 0;
      if (left > 0) {
        const k = 1 - left / 2.4;
        pulse.current.scale.setScalar(0.5 + k * 3.5);
        pulseMat.color.set(pulseState.current.color);
        pulseMat.opacity = 0.6 * (1 - k);
      }
    }
  });
  const walls = useMemo(() => [{ p: [-6, 1.6, -27] as [number, number, number], s: [0.08, 3.2, 10] as [number, number, number] }, { p: [12, 1.6, -27] as [number, number, number], s: [0.08, 3.2, 10] as [number, number, number] }, { p: [3, 1.6, -22] as [number, number, number], s: [18, 3.2, 0.08] as [number, number, number] }], []);
  return (
    <group>
      <BoxInstances items={walls} material={M.glass} castShadow={false} />
      <BoxInstances items={[{ p: [3, 3.25, -27], s: [18.2, 0.12, 10.2] }, ...[-6, 12].flatMap((x) => [-32, -22].map((z) => ({ p: [x, 1.6, z] as [number, number, number], s: [0.14, 3.2, 0.14] as [number, number, number] })))]} material={M.glassFrame} castShadow={false} />
      <BoxInstances items={[{ p: [-2, 0.45, -30], s: [5, 0.9, 1.2] }, { p: [9, 0.45, -30], s: [4, 0.9, 1.2] }, { p: [9, 0.45, -24], s: [4, 0.9, 1.2] }]} material={M.desk} />
      <group position={[3, 0, -27]}>
        <mesh position={[0, 0.07, 0]} material={M.pallet}><boxGeometry args={[1.4, 0.14, 1.2]} /></mesh>
        <mesh position={[0, 0.7, 0]} visible={openLot} material={M.cardboard}><boxGeometry args={[1.2, 1.1, 1.05]} /></mesh>
        <mesh position={[0, 1.9, 0]} material={M.graphite}><boxGeometry args={[0.2, 0.2, 2.2]} /></mesh>
        {[-1.05, 1.05].map((z) => <mesh key={z} position={[0, 0.95, z]} material={M.graphite}><boxGeometry args={[0.2, 1.9, 0.15]} /></mesh>)}
        <mesh ref={scan} position={[0, 0.9, 0]} rotation={[0, 0, Math.PI / 2]} visible={false}>
          <planeGeometry args={[1.7, 2.0]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={pulse} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} material={pulseMat} visible={false}>
          <ringGeometry args={[0.8, 1, 48]} />
        </mesh>
      </group>
    </group>
  );
}

function Subcontractor() {
  const sign = useMemo(() => textTexture([{ text: 'POWERPACK ASSEMBLERS', size: 80, color: '#e6edf3', weight: 800 }, { text: 'Battery-pack subcontracting · V-100006', size: 38, color: '#9fb0c3', weight: 600 }], 1024, 240, '#2b3a48'), []);
  return (
    <group position={[92, 0, -7]}>
      <mesh position={[0, 4.5, 0]} castShadow receiveShadow material={M.wall}><boxGeometry args={[20, 9, 30]} /></mesh>
      <mesh position={[0, 9.2, 0]} material={M.steel}><boxGeometry args={[20.6, 0.4, 30.6]} /></mesh>
      <mesh position={[-10.02, 6.7, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[14, 3.3]} /><meshStandardMaterial map={sign} /></mesh>
      <mesh position={[-10.05, 2.3, 0]} rotation={[0, -Math.PI / 2, 0]} material={M.steelLight}><planeGeometry args={[5, 4.6]} /></mesh>
      {[-8, 8].map((z) => <mesh key={z} position={[-10.05, 4.4, z]} rotation={[0, -Math.PI / 2, 0]} material={M.skylight}><planeGeometry args={[5, 1.1]} /></mesh>)}
    </group>
  );
}

function Van() {
  type VanSpot = 'home' | 'out' | 'back';
  const status = useGame((s): VanSpot => {
    const sh = s.game?.shipments.filter((x) => x.kind === 'subcon') ?? [];
    const open = sh.find((x) => x.stage !== 'received');
    return open ? (open.stage === 'gate' ? 'back' : 'out') : 'home';
  });
  const g = useRef<THREE.Group>(null);
  const anim = useRef<{ curve: THREE.CatmullRomCurve3 | null; t: number; rev: boolean }>({ curve: null, t: 0, rev: false });
  const spots = useMemo(() => ({ home: V(-2, -47), out: V(80, -7), back: V(-10, -41) }), []);
  const prev = useRef<VanSpot>(status);
  useEffect(() => {
    if (prev.current === status) return;
    const from = prev.current;
    prev.current = status;
    const a = spots[from];
    const b = spots[status];
    anim.current = { curve: new THREE.CatmullRomCurve3([a, V(a.x + (a.x > 50 ? -6 : 4), a.z - 8), V(71, -60), V(71, -12), b].filter((p, i, arr) => i === 0 || p.distanceTo(arr[i - 1]) > 0.5)), t: 0, rev: false };
    if (status === 'back' || status === 'home') anim.current.curve = new THREE.CatmullRomCurve3([a, V(71, -12), V(71, -60), V(b.x + 4, b.z - 10), b]);
  }, [status, spots]);
  useFrame((_, dt) => {
    if (!g.current) return;
    const a = anim.current;
    if (a.curve && a.t < 1) {
      a.t = Math.min(1, a.t + dt / 8);
      const p = a.curve.getPointAt(a.t);
      g.current.position.set(p.x, 0, p.z);
      g.current.rotation.y = headingOf(a.curve.getTangentAt(a.t));
    } else if (!a.curve) {
      const p = spots[status];
      g.current.position.set(p.x, 0, p.z);
      g.current.rotation.y = status === 'out' ? 0 : -Math.PI / 2;
    }
  });
  const packGlow = useMemo(() => glowMaterial('#14b8a6', 1.6), []);
  return (
    <group ref={g}>
      <mesh position={[0, 1.2, 0]} castShadow material={M.pearl}><boxGeometry args={[4.6, 2.0, 2.0]} /></mesh>
      <mesh position={[1.9, 1.5, 0]} material={M.darkPanel}><boxGeometry args={[0.8, 0.8, 1.9]} /></mesh>
      <mesh position={[0, 0.55, 1.01]} material={M.teal}><boxGeometry args={[4.6, 0.2, 0.02]} /></mesh>
      {[-1.5, 1.5].flatMap((x) => [-0.9, 0.9].map((z) => <mesh key={`${x}${z}`} position={[x, 0.38, z]} rotation={[Math.PI / 2, 0, 0]} material={M.rubber}><cylinderGeometry args={[0.38, 0.38, 0.25, 14]} /></mesh>))}
      <mesh position={[-1.2, 2.45, 0]} visible={status !== 'home'} material={status === 'back' ? packGlow : M.cardboard}><boxGeometry args={[1.6, 0.5, 1.4]} /></mesh>
    </group>
  );
}

export function Dock() {
  const [mainDocked, setMainDocked] = useState(false);
  const [jitDocked, setJitDocked] = useState(false);
  const vanBack = useGame((s) => !!s.game?.shipments.some((x) => x.kind === 'subcon' && x.stage === 'gate'));
  const open = [jitDocked ? 0 : -1, mainDocked ? 1 : -1, vanBack ? 2 : -1].filter((x) => x >= 0);
  return (
    <group>
      <DockDoors open={open} />
      <Truck doorX={-18} variant="main" onDock={setMainDocked} />
      <Truck doorX={-26} variant="jit" onDock={setJitDocked} />
      <Forklift active={mainDocked || jitDocked} />
      <QualityLab />
      <Subcontractor />
      <Van />
      <BoxInstances items={[{ p: [71, 0.01, -25], s: [10, 0.02, 150] }]} material={M.asphalt} castShadow={false} />
    </group>
  );
}

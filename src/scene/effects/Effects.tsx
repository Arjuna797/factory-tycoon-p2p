import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Billboard, Line } from '@react-three/drei';
import { eventBus } from '@/state/eventBus';
import { useUi } from '@/state/uiStore';
import { docColors, type DocColorKey } from '@/config/palette';
import { zoneAnchor } from '../layout';
import type { ZoneId } from '@/domain/documents/types';

interface Beam {
  id: number;
  doc: DocColorKey;
  curve: THREE.QuadraticBezierCurve3;
  points: THREE.Vector3[];
  born: number;
}

const order: DocColorKey[] = ['PR', 'RFQ', 'PO', 'GR', 'QI', 'INV', 'PAY'];
let beamId = 1;

function makeBeam(doc: DocColorKey, from: ZoneId, to: ZoneId): Beam {
  const a = new THREE.Vector3(...zoneAnchor(from));
  const b = new THREE.Vector3(...zoneAnchor(to));
  if (a.distanceTo(b) < 2) b.add(new THREE.Vector3(4, 2, -4));
  const mid = a.clone().lerp(b, 0.5);
  mid.y += 7 + a.distanceTo(b) * 0.28;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  return { id: beamId++, doc, curve, points: curve.getPoints(48), born: performance.now() / 1000 };
}

function BeamView({ beam, highlight }: { beam: Beam; highlight: number }) {
  const card = useRef<THREE.Group>(null);
  const line = useRef<{ material: THREE.Material & { opacity: number } } | null>(null);
  const color = docColors[beam.doc];
  const cardMat = useMemo(() => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3, toneMapped: false, transparent: true, side: THREE.DoubleSide }), [color]);
  useFrame(() => {
    const now = performance.now() / 1000;
    const age = now - beam.born;
    const k = Math.min(1, age / 2.4);
    const e = 1 - Math.pow(1 - k, 3);
    if (card.current) {
      card.current.visible = k < 1;
      card.current.position.copy(beam.curve.getPoint(e));
    }
    const lm = line.current?.material;
    if (lm) {
      const h = highlight > now ? 1 : 0;
      lm.opacity = h ? 0.95 : k < 1 ? 0.35 + 0.5 * e : Math.max(0.16, 0.85 - (age - 2.4) * 0.25);
    }
  });
  return (
    <group>
      <Line ref={line as never} points={beam.points} color={color} lineWidth={2.4} transparent opacity={0.3} toneMapped={false} />
      <group ref={card}>
        <Billboard>
          <mesh material={cardMat}>
            <planeGeometry args={[1.3, 0.85]} />
          </mesh>
          <mesh position={[0, 0, -0.01]}>
            <planeGeometry args={[2.6, 1.9]} />
            <meshBasicMaterial color={color} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </Billboard>
      </group>
    </group>
  );
}

/** Signature effect: every saved document flies as a glowing card along a light trail to the next zone. */
export function DocumentBeams() {
  const [beams, setBeams] = useState<Beam[]>([]);
  const [highlights, setHighlights] = useState<Record<number, number>>({});
  const cine = useUi((s) => s.cinematic);
  useEffect(
    () =>
      eventBus.on((e) => {
        if (e.type !== 'DocumentCreated') return;
        setBeams((b) => [...b.slice(-26), makeBeam(e.doc, e.from, e.to)]);
      }),
    [],
  );
  useEffect(() => {
    if (cine !== 'cycle') return;
    const now = performance.now() / 1000;
    const h: Record<number, number> = {};
    const sorted = [...beams].sort((a, b) => order.indexOf(a.doc) - order.indexOf(b.doc));
    sorted.forEach((b, i) => (h[b.id] = now + 0.6 + i * 0.45 + 2.5));
    setHighlights(h);
    sorted.forEach((b, i) => setTimeout(() => setBeams((list) => list.map((x) => (x.id === b.id ? { ...x, born: performance.now() / 1000 } : x))), 600 + i * 450));
  }, [cine]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      {beams.map((b) => (
        <BeamView key={b.id} beam={b} highlight={highlights[b.id] ?? 0} />
      ))}
    </group>
  );
}

export function DustMotes({ count = 500 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null);
  const { geo, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const sd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -58 + Math.random() * 116;
      pos[i * 3 + 1] = 1 + Math.random() * 12;
      pos[i * 3 + 2] = -34 + Math.random() * 68;
      sd[i] = Math.random() * 100;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo: g, seeds: sd };
  }, [count]);
  useFrame((s, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const t = s.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) + dt * 0.12;
      if (y > 13) y = 1;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t * 0.3 + seeds[i]) * dt * 0.08);
    }
    p.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#fff8e8" size={0.06} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} sizeAttenuation toneMapped={false} />
    </points>
  );
}

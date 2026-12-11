import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { M } from '../materials';
import { BoxInstances } from '../Factory';
import { useGame } from '@/state/gameStore';
import type { GameState, StockType } from '@/domain/documents/types';
import { RollingNumber } from '../RollingNumber';

const ROWS = [-30, -24, -18, -12];
const X0 = -56;
const BAY = 2.7;
const BAYS = 7;
const LEVELS = [0.15, 2.25, 4.35, 6.45];

/** Slot positions in a rack row, ordered bottom-left first. */
function slots(rowIdx: number, from: number, to: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let l = 0; l < LEVELS.length; l++) for (let b = 0; b < BAYS; b++) for (const k of [0, 1]) out.push([X0 + b * BAY + 0.72 + k * 1.26, LEVELS[l], ROWS[rowIdx]]);
  return out.slice(from, to);
}

const qty = (g: GameState | null, m: string, t?: StockType) => (g ? g.stock.filter((r) => r.material === m && !r.special && (!t || r.type === t) && r.sloc === 'RM01').reduce((s, r) => s + r.qty, 0) : 0);

function Pallets({ positions, count, material }: { positions: [number, number, number][]; count: number; material: THREE.Material }) {
  const box = useRef<THREE.InstancedMesh>(null);
  const base = useRef<THREE.InstancedMesh>(null);
  const geoBox = useMemo(() => new THREE.BoxGeometry(1.1, 1.25, 0.95), []);
  const geoBase = useMemo(() => new THREE.BoxGeometry(1.2, 0.14, 1.0), []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    positions.forEach((p, i) => {
      o.position.set(p[0], p[1] + 0.07, p[2]);
      o.updateMatrix();
      base.current!.setMatrixAt(i, o.matrix);
      o.position.set(p[0], p[1] + 0.77, p[2]);
      o.updateMatrix();
      box.current!.setMatrixAt(i, o.matrix);
    });
    base.current!.instanceMatrix.needsUpdate = true;
    box.current!.instanceMatrix.needsUpdate = true;
  }, [positions]);
  useLayoutEffect(() => {
    const n = Math.min(count, positions.length);
    box.current!.count = n;
    base.current!.count = n;
  }, [count, positions.length]);
  return (
    <>
      <instancedMesh ref={base} args={[geoBase, M.pallet, Math.max(1, positions.length)]} castShadow frustumCulled={false} />
      <instancedMesh ref={box} args={[geoBox, material, Math.max(1, positions.length)]} castShadow frustumCulled={false} />
    </>
  );
}

function Beacon({ position }: { position: [number, number, number] }) {
  const head = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const on = useGame((s) => !!s.game?.reorderAlarm);
  useFrame((_, dt) => {
    if (!head.current) return;
    head.current.visible = on;
    head.current.rotation.y += dt * 4.2;
    if (light.current) light.current.intensity = on ? 30 + 20 * Math.sin(performance.now() / 120) : 0;
  });
  return (
    <group position={position}>
      <pointLight ref={light} color="#ff9f1c" distance={22} decay={1.5} intensity={0} position={[0, -0.6, 0]} />
      <mesh position={[0, -0.4, 0]} material={M.graphite}><cylinderGeometry args={[0.08, 0.08, 0.8, 8]} /></mesh>
      <mesh material={on ? M.amberGlow : M.graphite}><cylinderGeometry args={[0.22, 0.26, 0.42, 16]} /></mesh>
      <group ref={head}>
        <mesh position={[0.9, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.7, 2, 16, 1, true]} />
          <meshBasicMaterial color="#ff9f1c" transparent opacity={0.18} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

export function Store() {
  const game = useGame((s) => s.game);
  const alarm = !!game?.reorderAlarm;
  const structure = useMemo(() => {
    const ups: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const beams: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (const z of ROWS) {
      for (let b = 0; b <= BAYS; b++) for (const dz of [-0.55, 0.55]) ups.push({ p: [X0 + b * BAY, 4.3, z + dz], s: [0.12, 8.6, 0.12] });
      for (const y of LEVELS) for (const dz of [-0.55, 0.55]) beams.push({ p: [X0 + (BAYS * BAY) / 2, y, z + dz], s: [BAYS * BAY, 0.14, 0.1] });
    }
    return { ups, beams };
  }, []);
  const cellSlots = useMemo(() => [...slots(0, 0, 56), ...slots(1, 0, 56)], []);
  // Menu showcase: without a game, show a typical stock picture.
  const cellUnr = game ? qty(game, 'RM-1001', 'UNR') : 61_200;
  const cellQi = qty(game, 'RM-1001', 'QI');
  const cellBlk = qty(game, 'RM-1001', 'BLK');
  const nUnr = Math.ceil(cellUnr / 4000);
  const nQi = Math.ceil(cellQi / 4000);
  const nBlk = Math.ceil(cellBlk / 4000);
  const qiSlots = useMemo(() => cellSlots.slice(nUnr), [cellSlots, nUnr]);
  const blkSlots = useMemo(() => cellSlots.slice(nUnr + nQi), [cellSlots, nUnr, nQi]);
  const cellMat = useMemo(() => M.cardboard.clone(), []);
  useFrame((s) => {
    cellMat.emissive.set(alarm ? '#ff8a00' : '#000000');
    cellMat.emissiveIntensity = alarm ? 0.35 + 0.3 * Math.sin(s.clock.elapsedTime * 4) : 0;
  });
  const qiMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d9b46a', emissive: '#f59e0b', emissiveIntensity: 0.35, roughness: 0.8 }), []);
  const blkMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b96b6b', emissive: '#e5484d', emissiveIntensity: 0.4, roughness: 0.8 }), []);
  const packMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#203040', emissive: '#14b8a6', emissiveIntensity: 0.45, roughness: 0.4, metalness: 0.3 }), []);
  const groups = useMemo(
    () => [
      { m: 'RM-1002', label: 'BMS boards', slots: slots(2, 0, 28), per: 100, mat: M.white, demo: 1200 },
      { m: 'RM-1004', label: 'Tyres', slots: slots(2, 28, 56), per: 80, mat: M.rubber, demo: 900 },
      { m: 'RM-1005', label: 'Seats', slots: slots(3, 0, 28), per: 40, mat: M.graphite, demo: 400 },
      { m: 'SF-2001', label: 'Battery packs', slots: slots(3, 28, 56), per: 25, mat: packMat, demo: 0 },
    ],
    [packMat],
  );
  const rop = game?.materials.find((m) => m.id === 'RM-1001')?.reorderPoint ?? 0;
  const amount = (m: string, demo: number) => (game ? qty(game, m) : demo);
  return (
    <group>
      <BoxInstances items={structure.ups} material={M.steel} />
      <BoxInstances items={structure.beams} material={M.safety} />
      <Pallets positions={cellSlots} count={nUnr} material={cellMat} />
      <Pallets positions={qiSlots} count={nQi} material={qiMat} />
      <Pallets positions={blkSlots} count={nBlk} material={blkMat} />
      {groups.map((gr) => (
        <Pallets key={gr.m} positions={gr.slots} count={Math.ceil(amount(gr.m, gr.demo) / gr.per)} material={gr.mat} />
      ))}
      <Beacon position={[-46.5, 9.3, -27]} />
      {game && (
        <>
          <Html position={[-46.5, 10.6, -27]} center zIndexRange={[3, 0]}>
            <div className={`counter-label ${cellUnr < rop ? 'low' : ''}`}>
              RM-1001 cells · UNR <RollingNumber value={cellUnr} />
              {cellQi > 0 && <> · QI <RollingNumber value={cellQi} /></>}
              {cellBlk > 0 && <> · BLK <RollingNumber value={cellBlk} /></>}
            </div>
          </Html>
          <Html position={[-46.5, 10.2, -15]} center zIndexRange={[3, 0]}>
            <div className="counter-label" style={{ lineHeight: 1.45, textAlign: 'left' }}>
              {groups.map((gr) => (
                <div key={gr.m}>
                  {gr.m} {gr.label} · <RollingNumber value={qty(game, gr.m)} />
                </div>
              ))}
            </div>
          </Html>
        </>
      )}
    </group>
  );
}

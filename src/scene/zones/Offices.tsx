import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import { M, glowMaterial } from '../materials';
import { BoxInstances } from '../Factory';
import { isLand, mapBounds, seaRoute, roadRoute, places, alongRoute, type LonLat } from '@/config/worldMap';
import { useGame } from '@/state/gameStore';
import { useUi } from '@/state/uiStore';
import { stockRequirementsList } from '@/domain/engine/mrp';
import { computeKpis } from '@/domain/engine/scoring';
import { formatInr } from '@/domain/engine/money';
import { shipmentProgress } from '@/ui/views/WorldMap';
import { docColors } from '@/config/palette';

const DECK_Y = 5;

function GlassCabin({ x0, x1, z0, z1, y = DECK_Y, h = 3.2 }: { x0: number; x1: number; z0: number; z1: number; y?: number; h?: number }) {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  const frames = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (const x of [x0, x1]) for (const z of [z0, z1]) out.push({ p: [x, y + h / 2, z], s: [0.12, h, 0.12] });
    for (const z of [z0, z1]) out.push({ p: [cx, y + h, z], s: [w, 0.12, 0.12] });
    for (const x of [x0, x1]) out.push({ p: [x, y + h, cz], s: [0.12, 0.12, d] });
    for (let x = x0 + 2.5; x < x1; x += 2.5) out.push({ p: [x, y + h / 2, z0], s: [0.06, h, 0.06] }, { p: [x, y + h / 2, z1], s: [0.06, h, 0.06] });
    for (let z = z0 + 2.5; z < z1; z += 2.5) out.push({ p: [x0, y + h / 2, z], s: [0.06, h, 0.06] });
    return out;
  }, [x0, x1, z0, z1, y, h, cx, cz, w, d]);
  return (
    <group>
      <BoxInstances items={frames} material={M.glassFrame} castShadow={false} />
      <mesh position={[cx, y + h / 2, z0]} material={M.glass}><planeGeometry args={[w, h]} /></mesh>
      <mesh position={[cx, y + h / 2, z1]} material={M.glass}><planeGeometry args={[w, h]} /></mesh>
      <mesh position={[x0, y + h / 2, cz]} rotation={[0, Math.PI / 2, 0]} material={M.glass}><planeGeometry args={[d, h]} /></mesh>
    </group>
  );
}

function Desks({ positions }: { positions: [number, number][] }) {
  const items = useMemo(() => positions.flatMap(([x, z]) => [{ p: [x, DECK_Y + 0.75, z] as [number, number, number], s: [1.6, 0.06, 0.8] as [number, number, number] }, { p: [x, DECK_Y + 0.37, z] as [number, number, number], s: [1.5, 0.74, 0.06] as [number, number, number] }]), [positions]);
  const screens = useMemo(() => positions.map(([x, z]) => ({ p: [x - 0.2, DECK_Y + 1.1, z] as [number, number, number], s: [0.06, 0.45, 0.7] as [number, number, number] })), [positions]);
  return (
    <>
      <BoxInstances items={items} material={M.desk} />
      <BoxInstances items={screens} material={M.tealGlow} castShadow={false} />
    </>
  );
}

function HoloMap() {
  const W = 6;
  const H = (W * (mapBounds.latMax - mapBounds.latMin)) / (mapBounds.lonMax - mapBounds.lonMin) * 1.1;
  const to3 = ([lon, lat]: LonLat, y = 0): [number, number, number] => [((lon - mapBounds.lonMin) / (mapBounds.lonMax - mapBounds.lonMin) - 0.5) * W, y, (0.5 - (lat - mapBounds.latMin) / (mapBounds.latMax - mapBounds.latMin)) * H];
  const dots = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let lon = mapBounds.lonMin; lon <= mapBounds.lonMax; lon += 1.1) for (let lat = mapBounds.latMin; lat <= mapBounds.latMax; lat += 1.1) if (isLand([lon, lat])) pts.push(to3([lon, lat]));
    return pts;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ref = useRef<THREE.InstancedMesh>(null);
  const dotMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#43d9ff', transparent: true, opacity: 0.75, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }), []);
  const dotGeo = useMemo(() => new THREE.CircleGeometry(0.035, 6).rotateX(-Math.PI / 2), []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    dots.forEach((p, i) => {
      o.position.set(...p);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [dots]);
  const sea = useMemo(() => seaRoute.map((p) => to3(p, 0.02)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const road = useMemo(() => roadRoute.map((p) => to3(p, 0.03)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const ship = useRef<THREE.Group>(null);
  const delayed = useGame((s) => !!s.game?.shipments.some((x) => x.kind === 'import' && x.delayDays > 0 && x.stage !== 'received'));
  const paidCn = useGame((s) => !!s.game?.payments.some((p) => p.vendor === 'V-100001'));
  const grid = useMemo(() => new THREE.GridHelper(W, 16, '#1d6e8a', '#12465a'), [W]);
  useFrame((state) => {
    const g = useGame.getState().game;
    const s = g?.shipments.find((x) => x.kind === 'import' && x.stage !== 'received' && x.stage !== 'gate');
    if (!ship.current) return;
    ship.current.visible = !!s;
    if (g && s) {
      const pr = shipmentProgress(g.now, s);
      const p = to3(alongRoute(pr.leg === 'sea' ? seaRoute : roadRoute, pr.t), 0.08);
      ship.current.position.set(...p);
      ship.current.rotation.y += 0.02;
      ship.current.children[1].scale.setScalar(1 + 0.35 * Math.sin(state.clock.elapsedTime * 4));
    }
  });
  return (
    <group>
      <primitive object={grid} position={[0, -0.01, 0]} scale={[1, 1, H / W]} />
      <instancedMesh ref={ref} args={[dotGeo, dotMat, dots.length]} />
      <Line points={sea} color={delayed ? '#FF9F1C' : '#3B82F6'} lineWidth={2.2} dashed dashSize={0.12} gapSize={0.06} transparent opacity={0.95} />
      <Line points={road} color="#22C55E" lineWidth={2.6} />
      {[
        { p: places.shenzhen, c: paidCn ? '#2BB673' : docColors.RFQ, l: 'Shenzhen · VoltCell' },
        { p: places.ningbo, c: docColors.RFQ, l: 'Ningbo · Cellforce' },
        { p: places.pune, c: '#14B8A6', l: 'Pune · Plant 1000' },
      ].map((pin) => (
        <group key={pin.l} position={to3(pin.p)}>
          <mesh position={[0, 0.18, 0]} material={glowMaterial(pin.c, 2.4)}><cylinderGeometry args={[0.012, 0.012, 0.36, 6]} /></mesh>
          <mesh position={[0, 0.38, 0]} material={glowMaterial(pin.c, 3)}><sphereGeometry args={[0.055, 12, 10]} /></mesh>
        </group>
      ))}
      <group ref={ship}>
        <mesh material={M.whiteGlow}><coneGeometry args={[0.07, 0.18, 4]} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.1, 0.13, 24]} /><meshBasicMaterial color={delayed ? '#FF9F1C' : '#ffffff'} transparent opacity={0.8} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

function SourcingTable() {
  const holo = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (holo.current) holo.current.position.y = 1.35 + Math.sin(s.clock.elapsedTime * 0.8) * 0.02;
  });
  const cone = useMemo(() => new THREE.MeshBasicMaterial({ color: '#3fd6ff', transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), []);
  return (
    <group position={[47, DECK_Y, 18.5]}>
      <mesh position={[0, 0.5, 0]} material={M.graphite} castShadow><cylinderGeometry args={[0.6, 0.9, 1, 24]} /></mesh>
      <mesh position={[0, 1.05, 0]} material={M.darkPanel}><boxGeometry args={[6.6, 0.12, 4.6]} /></mesh>
      <mesh position={[0, 1.12, 0]} material={glowMaterial('#0e5c74', 1.4)}><boxGeometry args={[6.4, 0.02, 4.4]} /></mesh>
      <mesh position={[0, 1.25, 0]} material={cone}><cylinderGeometry args={[3.2, 3.4, 0.4, 32, 1, true]} /></mesh>
      <group ref={holo} position={[0, 1.35, 0]}>
        <HoloMap />
      </group>
    </group>
  );
}

function ControlScreens() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 2500);
    return () => clearInterval(t);
  }, []);
  const game = useGame((s) => s.game);
  const near = useUi((s) => s.focusZone === 'control' && s.screen === 'game');
  const data = useMemo(() => {
    if (!game) return null;
    const series = stockRequirementsList(game, 'RM-1001', 30).series;
    const max = Math.max(1, ...series.map((p) => p.projected), 80_000);
    const pts = series.map((p, i) => [-2.6 + (i / (series.length - 1)) * 5.2, -1 + (Math.max(-0.1 * max, p.projected) / max) * 2, 0.02] as [number, number, number]);
    return { pts, k: computeKpis(game), rop: -1 + (60_000 / max) * 2, alerts: game.alerts.slice(0, 3) };
  }, [tick, game?.story.chapter, game?.stock.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group position={[59.4, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
      {[-6.5, 0, 6.5].map((x) => (
        <group key={x} position={[x, 4.2, 0]}>
          <mesh material={M.graphite}><boxGeometry args={[6.1, 3.6, 0.2]} /></mesh>
          <mesh position={[0, 0, 0.11]} material={M.screen}><planeGeometry args={[5.8, 3.3]} /></mesh>
        </group>
      ))}
      {data && (
        <>
          <group position={[0, 4.2, 0.13]}>
            <Line points={data.pts} color="#14B8A6" lineWidth={2.5} />
            <Line points={[[-2.6, data.rop, 0.03], [2.6, data.rop, 0.03]]} color="#FF9F1C" lineWidth={1.5} dashed dashSize={0.15} gapSize={0.1} />
          </group>
          {near && <Html position={[0, 5.75, 0.2]} center transform={false} zIndexRange={[4, 0]}>
            <div className="screen-label">MD04 · RM-1001 projected stock (30 d)</div>
          </Html>}
          {near && <Html position={[-6.5, 4.2, 0.2]} center zIndexRange={[4, 0]}>
            <div className="screen-label">
              LINE UPTIME<br /><b>{data.k.lineUptimePct}%</b><br />CELL COVER<br /><b>{Number.isFinite(data.k.cellCoverageDays) ? `${data.k.cellCoverageDays} d` : '—'}</b><br />SCOOTERS<br /><b>{data.k.scootersBuilt}</b>
            </div>
          </Html>}
          {near && <Html position={[6.5, 4.2, 0.2]} center zIndexRange={[4, 0]}>
            <div className="screen-label" style={{ textAlign: 'left', maxWidth: 220, whiteSpace: 'normal' }}>
              ALERTS<br />
              {data.alerts.length ? data.alerts.map((a) => <div key={a.id} style={{ color: a.severity === 'critical' ? '#ff8a8e' : a.severity === 'warning' ? '#ffd18a' : '#a7f3e7' }}>• {a.title}</div>) : '—'}
              <div style={{ marginTop: 4 }}>OPEN GR/IR {formatInr(data.k.openGrIrInr, { compact: true })}</div>
            </div>
          </Html>}
        </>
      )}
    </group>
  );
}

export function Offices() {
  const deckCols = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let z = -32; z <= 34; z += 6) for (const x of [42.5, 52]) if (!(z > -10 && z < 10)) out.push({ p: [x, DECK_Y / 2, z], s: [0.3, DECK_Y, 0.3] });
    return out;
  }, []);
  const rails = useMemo(() => [{ p: [42.2, DECK_Y + 0.55, 22] as [number, number, number], s: [0.06, 1.1, 24] as [number, number, number] }, { p: [42.2, DECK_Y + 0.55, -21] as [number, number, number], s: [0.06, 1.1, 22] as [number, number, number] }], []);
  return (
    <group>
      {/* Mezzanine decks (north for finance, south for purchasing) */}
      <mesh position={[51, DECK_Y - 0.15, 22]} castShadow receiveShadow material={M.wallDark}><boxGeometry args={[18, 0.3, 26]} /></mesh>
      <mesh position={[51, DECK_Y - 0.15, -21]} castShadow receiveShadow material={M.wallDark}><boxGeometry args={[18, 0.3, 22]} /></mesh>
      <BoxInstances items={deckCols} material={M.steel} />
      <BoxInstances items={rails} material={M.glassFrame} castShadow={false} />
      {/* Stairs */}
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[40.6 - i * 0.0, (i + 0.5) * (DECK_Y / 12), 9.6 + i * 0.32]} material={M.steelLight}><boxGeometry args={[1.6, 0.08, 0.34]} /></mesh>
      ))}
      <GlassCabin x0={44} x1={59.5} z0={12.5} z1={29.5} />
      <GlassCabin x0={50} x1={59.5} z0={30} z1={35} h={3} />
      <GlassCabin x0={44} x1={59.5} z0={-31} z1={-12.5} />
      <Desks positions={[[52, 14.5], [55, 14.5], [52, 26], [55, 26], [56.5, 32.5]]} />
      <Desks positions={[[48, -28], [52, -28], [56, -28], [48, -16], [52, -16], [56, -16]]} />
      <SourcingTable />
      {/* Control room console */}
      <mesh position={[54, 0.5, 0]} material={M.graphite} castShadow><boxGeometry args={[1.4, 1, 10]} /></mesh>
      <BoxInstances items={[-3.5, -1.2, 1.2, 3.5].map((z) => ({ p: [54.4, 1.25, z] as [number, number, number], s: [0.06, 0.5, 1.6] as [number, number, number] }))} material={M.tealGlow} castShadow={false} />
      <ControlScreens />
    </group>
  );
}

import { useMemo } from 'react';
import { landPolygons, mapBounds, seaRoute, roadRoute, places, alongRoute, type LonLat } from '@/config/worldMap';
import { formatGameDateTime } from '@/domain/engine/simClock';
import { Modal } from '../common/Modal';
import { useG } from '../hooks';
import { useUi } from '@/state/uiStore';
import { vendorName } from '../transactions/shared';

const W = 900;
const H = (W * (mapBounds.latMax - mapBounds.latMin)) / (mapBounds.lonMax - mapBounds.lonMin) * 1.1;
const px = ([lon, lat]: LonLat): [number, number] => [((lon - mapBounds.lonMin) / (mapBounds.lonMax - mapBounds.lonMin)) * W, ((mapBounds.latMax - lat) / (mapBounds.latMax - mapBounds.latMin)) * H];
const path = (pts: LonLat[], close = false) => pts.map((p, i) => `${i ? 'L' : 'M'}${px(p).map((n) => n.toFixed(1)).join(',')}`).join('') + (close ? 'Z' : '');

/** Progress (0..1) of a shipment along sea + road, for the ship/truck marker. */
export function shipmentProgress(now: number, s: { departAt: number; portAt: number; arriveAt: number }) {
  if (now <= s.departAt) return { leg: 'sea' as const, t: 0 };
  if (now < s.portAt) return { leg: 'sea' as const, t: (now - s.departAt) / (s.portAt - s.departAt) };
  return { leg: 'road' as const, t: Math.min(1, (now - s.portAt) / Math.max(1, s.arriveAt - s.portAt)) };
}

export function WorldMapView() {
  const g = useG((x) => x);
  const close = () => useUi.getState().openView(null);
  const ships = g.shipments.filter((s) => s.kind === 'import');
  const land = useMemo(() => landPolygons.map((p) => path(p, true)), []);
  return (
    <Modal title="Global sourcing map & shipment tracker" onClose={close} size="wide">
      <div className="surface" style={{ padding: 10, background: 'radial-gradient(120% 120% at 50% 0%, #0d2233, #08111b)' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Map of the sea route from Shenzhen to Nhava Sheva and road to Pune">
          <defs>
            <pattern id="grid" width="22.5" height="22.5" patternUnits="userSpaceOnUse"><path d="M22.5 0H0V22.5" fill="none" stroke="#12324a" strokeWidth="0.6" /></pattern>
            <filter id="glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <rect width={W} height={H} fill="url(#grid)" />
          {land.map((d, i) => <path key={i} d={d} fill="#123049" stroke="#1f6f86" strokeWidth={0.8} />)}
          <path d={path(seaRoute)} fill="none" stroke={ships.some((s) => s.delayDays) ? '#FF9F1C' : '#3B82F6'} strokeWidth={2} strokeDasharray="6 5" filter="url(#glow)" />
          <path d={path(roadRoute)} fill="none" stroke="#22C55E" strokeWidth={2.4} />
          {g.vendors.filter((v) => v.country === 'CN').map((v) => {
            const [x, y] = px([v.lon, v.lat]);
            const paid = g.payments.some((p) => p.vendor === v.id);
            return (
              <g key={v.id}>
                <circle cx={x} cy={y} r={7} fill={paid ? '#2BB673' : '#06B6D4'} filter="url(#glow)" />
                <text x={x + 10} y={y - 8} fill="#E6EDF3" fontSize={12} fontWeight={600}>{v.city}</text>
                <text x={x + 10} y={y + 6} fill="#9FB0C3" fontSize={10}>{vendorName(g, v.id)}{paid ? ' ✔ paid' : ''}</text>
              </g>
            );
          })}
          {[{ p: places.nhavaSheva, l: 'Nhava Sheva (JNPT)' }, { p: places.pune, l: 'Pune · Plant 1000' }].map(({ p, l }) => {
            const [x, y] = px(p);
            return <g key={l}><circle cx={x} cy={y} r={5} fill="#14B8A6" /><text x={x + (l.startsWith('Pune') ? 8 : -132)} y={y + (l.startsWith('Pune') ? 14 : -6)} fill="#CFE" fontSize={11}>{l}</text></g>;
          })}
          {ships.filter((s) => s.stage !== 'received' && s.stage !== 'gate').map((s) => {
            const pr = shipmentProgress(g.now, s);
            const [x, y] = px(alongRoute(pr.leg === 'sea' ? seaRoute : roadRoute, pr.t));
            return (
              <g key={s.id} filter="url(#glow)">
                <circle cx={x} cy={y} r={9} fill="none" stroke={s.delayDays ? '#FF9F1C' : '#E6EDF3'} strokeWidth={2} />
                <circle cx={x} cy={y} r={4} fill={s.delayDays ? '#FF9F1C' : '#E6EDF3'} />
                <text x={x + 12} y={y + 4} fill="#E6EDF3" fontSize={11}>{pr.leg === 'sea' ? '🚢' : '🚚'} PO {s.po}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table className="dt">
          <thead><tr><th>Shipment</th><th>PO</th><th>Stage</th><th>Departs</th><th>Port</th><th>ETA Pune</th><th>Delay</th></tr></thead>
          <tbody>
            {ships.length === 0 && <tr><td colSpan={7} className="empty">No import shipments yet.</td></tr>}
            {ships.map((s) => <tr key={s.id}><td className="mono">{s.id}</td><td className="mono">{s.po}</td><td>{s.stage}</td><td>{formatGameDateTime(s.departAt)}</td><td>{formatGameDateTime(s.portAt)}</td><td>{formatGameDateTime(s.arriveAt)}</td><td>{s.delayDays ? `${s.delayDays} d` : '—'}</td></tr>)}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>Stylised coastlines for illustration. Time is compressed: an 18-day voyage takes a few real minutes at 20× (or use Next event).</p>
    </Modal>
  );
}

import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { computeKpis } from '@/domain/engine/scoring';
import { stockRequirementsList } from '@/domain/engine/mrp';
import { formatInr } from '@/domain/engine/money';
import { Modal } from '../common/Modal';
import { useG } from '../hooks';
import { useUi } from '@/state/uiStore';

export function KpiDashboard() {
  const g = useG((x) => x);
  const close = () => useUi.getState().openView(null);
  const k = useMemo(() => computeKpis(g), [g]);
  const proj = useMemo(() => stockRequirementsList(g, 'RM-1001', 30).series.map((p) => ({ d: p.date.slice(5), v: Math.round(p.projected) })), [g]);
  const cards: [string, string, string][] = [
    ['Line uptime', `${k.lineUptimePct}%`, 'Assembly running vs stopped hours'],
    ['Cell coverage', Number.isFinite(k.cellCoverageDays) ? `${k.cellCoverageDays} days` : '—', 'Unrestricted RM-1001 ÷ daily usage'],
    ['OTIF delivery', `${k.otifPct}%`, 'On-time receipts ÷ all receipts'],
    ['Avg. lead time', k.avgLeadTimeDays ? `${k.avgLeadTimeDays} days` : '—', 'PO creation → goods receipt'],
    ['Cash-discount capture', `${k.discountCapturePct}%`, 'Discount terms actually taken'],
    ['Open GR/IR', formatInr(k.openGrIrInr, { compact: true }), 'Received not invoiced (Cr) / vice versa'],
    ['Days payable outstanding', k.dpoDays ? `${k.dpoDays} days` : '—', 'Invoice posting → payment'],
    ['Open commitments', formatInr(k.commitmentInr, { compact: true }), 'PO value not yet invoiced'],
    ['Scooters built', String(k.scootersBuilt), `Shipped ${g.production.scootersShipped}`],
  ];
  return (
    <Modal title="KPI dashboard — Plant 1000" onClose={close} size="wide">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12, marginBottom: 16 }}>
        {cards.map(([label, value, hint]) => (
          <div key={label} className="stat-card">
            <span>{label}</span>
            <b>{value}</b>
            <div><small>{hint}</small></div>
          </div>
        ))}
      </div>
      <h3 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', margin: '0 0 8px' }}>RM-1001 projected availability (30 days)</h3>
      <div className="surface" style={{ height: 240, padding: 10 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={proj}>
            <defs><linearGradient id="kp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B82F6" stopOpacity={0.4} /><stop offset="1" stopColor="#3B82F6" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="#1e2b3a" vertical={false} />
            <XAxis dataKey="d" tick={{ fill: '#9FB0C3', fontSize: 11 }} stroke="#263445" interval={3} />
            <YAxis tick={{ fill: '#9FB0C3', fontSize: 11 }} stroke="#263445" tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            <Tooltip contentStyle={{ background: '#0F1722', border: '1px solid #263445', borderRadius: 8 }} />
            <Area type="stepAfter" dataKey="v" stroke="#3B82F6" fill="url(#kp)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Modal>
  );
}

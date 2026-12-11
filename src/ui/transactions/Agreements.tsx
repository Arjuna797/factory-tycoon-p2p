import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Field, SelectF4, NumInput, DateInput, Section, TextInput } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { Simplified, TAccountMini } from '../common/Chips';
import { useG } from '../hooks';
import { TxFrame, Kv, vendorName, vendorOptions, matOptions, fmtQty, useSubmit, todayOf } from './shared';
import { addDays, formatGameDateTime } from '@/domain/engine/simClock';
import { formatInr } from '@/domain/engine/money';
import { vendorEvaluation } from '@/domain/engine/scoring';
import { availableQty, type D } from '@/domain/engine/engineCore';
import type { GameState } from '@/domain/documents/types';

const avail = (g: GameState, m: string) => availableQty(g as unknown as D, m, { sloc: 'RM01' });

export function ME31L() {
  const g = useG((x) => x);
  const today = todayOf(g);
  const [vendor, setVendor] = useState('V-100003');
  const [mat, setMat] = useState('RM-1003');
  const [target, setTarget] = useState<number | ''>(2400);
  const [price, setPrice] = useState<number | ''>(18400);
  const [validTo, setValidTo] = useState(addDays(today, 365));
  const { error, submit } = useSubmit();
  const v = g.vendors.find((x) => x.id === vendor);
  return (
    <TxFrame tcode="ME31L" error={error} footer={<><span className="hint">No FI posting — an outline agreement is a long-term commitment.</span><div style={{ flex: 1 }} /><button className="btn primary" onClick={() => submit({ type: 'CREATE_SA', vendor, material: mat, targetQty: Number(target), validTo, netPrice: Number(price) })}>Save agreement</button></>}>
      <div className="obj-header">
        <Kv label="Agreement type (EVART)">LP — Scheduling agreement</Kv>
        <Kv label="ERS">{v?.ers ? '✔ Active (XERSY)' : 'Not active'}</Kv>
        <Kv label="Target value">{formatInr((Number(target) || 0) * (Number(price) || 0), { compact: true })}</Kv>
      </div>
      <div className="form-grid">
        <Field label="Vendor" tech="LIFNR" required>{(id) => <SelectF4 id={id} value={vendor} onChange={setVendor} options={vendorOptions(g, (x) => g.vendors.find((vv) => vv.id === x)?.country === 'IN')} />}</Field>
        <Field label="Material" tech="EMATN" required>{(id) => <SelectF4 id={id} value={mat} onChange={setMat} options={matOptions(g, (x) => x.startsWith('RM'))} />}</Field>
        <Field label="Target quantity" tech="KTMNG" required help="Expected 12-month volume (e.g. 8 motors/day × 300 days).">{(id) => <NumInput id={id} value={target} onChange={setTarget} />}</Field>
        <Field label="Net price (₹)" tech="NETPR" required>{(id) => <NumInput id={id} value={price} onChange={setPrice} />}</Field>
        <Field label="Validity start" tech="KDATB">{(id) => <TextInput id={id} value={today} mono />}</Field>
        <Field label="Validity end" tech="KDATE" required>{(id) => <DateInput id={id} value={validTo} onChange={setValidTo} />}</Field>
        <Field label="Plant / storage location" tech="WERKS / LGORT">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>1000 / LN01 line-side</div>}</Field>
      </div>
    </TxFrame>
  );
}

export function ME38() {
  const g = useG((x) => x);
  const today = todayOf(g);
  const sas = g.pos.filter((p) => p.kind === 'LP');
  const [sa, setSa] = useState(sas[sas.length - 1]?.number ?? '');
  const lines = g.scheduleLines.filter((l) => l.po === sa);
  const [draft, setDraft] = useState<{ date: string; qty: number }[]>([1, 2, 3, 4, 5].map((i) => ({ date: addDays(today, i), qty: 8 })));
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="ME38" size="wide" error={error} footer={<><span className="hint">Trucks arrive at 07:00 on each delivery date — receive them in MIGO (scheduling agreement).</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!sa || !draft.length} onClick={() => submit({ type: 'MAINTAIN_SCHEDULE', sa, lines: draft }, { close: false }) && setDraft([])}>Save schedule lines</button></>}>
      {sas.length === 0 && <div className="callout warn">⚠ Create a scheduling agreement in ME31L first.</div>}
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Scheduling agreement" tech="EBELN">{(id) => <SelectF4 id={id} value={sa} onChange={setSa} options={sas.map((p) => ({ value: p.number, label: `${vendorName(g, p.vendor)} · ${p.items[0].material}` }))} />}</Field>
      </div>
      <Section title="New schedule lines" extra={<button className="btn sm ghost" onClick={() => setDraft((d) => [...d, { date: addDays(d[d.length - 1]?.date ?? today, 1), qty: 8 }])}>+ Add line</button>}>
        <div className="callout">Aligned to the production plan: 8 scooters/day → 8 hub motors/day delivered just-in-time to line-side LN01.</div>
        {draft.map((l, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 10, marginBottom: 8 }}>
            <DateInput id={`d${i}`} value={l.date} onChange={(v) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, date: v } : x)))} />
            <NumInput id={`q${i}`} value={l.qty} onChange={(v) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, qty: Number(v) || 0 } : x)))} />
            <button className="btn ghost" onClick={() => setDraft((d) => d.filter((_, j) => j !== i))} aria-label="Remove line">✕</button>
          </div>
        ))}
      </Section>
      <Section title="Existing schedule lines (EKET)">
        <DataTable rows={lines} rowKey={(l) => String(l.line)} empty="None yet." columns={[
          { key: 'l', label: 'Line', tech: 'ETENR', render: (l) => l.line },
          { key: 'd', label: 'Delivery date', tech: 'EINDT', render: (l) => l.date },
          { key: 'q', label: 'Scheduled qty', num: true, render: (l) => l.qty },
          { key: 'g', label: 'GR qty', tech: 'WEMNG', num: true, render: (l) => l.grQty },
          { key: 't', label: 'Truck', render: (l) => (l.arrived ? `Arrived${l.truckLateBy ? ` (+${l.truckLateBy / 60} h late)` : ''}` : `Due ${formatGameDateTime(l.truckDueAt)}`) },
        ]} />
      </Section>
    </TxFrame>
  );
}

export function ME2O() {
  const g = useG((x) => x);
  const pos = g.pos.filter((p) => p.items[0].itemCategory === 'L');
  const [poNo, setPoNo] = useState(pos.find((p) => p.components.some((c) => c.providedQty < c.qty))?.number ?? pos[0]?.number ?? '');
  const po = g.pos.find((p) => p.number === poNo);
  const { error, submit } = useSubmit();
  const pending = po?.components.some((c) => c.providedQty < c.qty);
  return (
    <TxFrame tcode="ME2O" size="wide" error={error} footer={<><span className="hint">Movement 541: RM01 → special stock O at the vendor. <b>No accounting entry</b>.</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!po || !pending} onClick={() => po && submit({ type: 'PROVIDE_COMPONENTS', po: po.number })}>Post transfer (541)</button></>}>
      {pos.length === 0 && <div className="callout warn">⚠ No subcontracting PO yet — create one in ME21N with item category L.</div>}
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Subcontracting PO" tech="EBELN">{(id) => <SelectF4 id={id} value={poNo} onChange={setPoNo} options={pos.map((p) => ({ value: p.number, label: `${vendorName(g, p.vendor)} · ${fmtQty(p.items[0].qty)} packs` }))} />}</Field>
      </div>
      {po && (
        <>
          {po.releaseRequired && !po.released && <div className="callout warn">⚠ PO {po.number} must be released in ME29N before components can be provided.</div>}
          <DataTable rows={po.components} rowKey={(c) => c.material} columns={[
            { key: 'm', label: 'Component', tech: 'MATNR', render: (c) => <span className="mono">{c.material}</span> },
            { key: 'r', label: 'Required', tech: 'BDMNG', num: true, render: (c) => fmtQty(c.qty) },
            { key: 'p', label: 'Provided (O)', num: true, render: (c) => fmtQty(c.providedQty) },
            { key: 'u', label: 'Consumed (543)', tech: 'ENMNG', num: true, render: (c) => fmtQty(c.consumedQty) },
            { key: 'a', label: 'Available RM01', num: true, render: (c) => <span style={{ color: avail(g, c.material) < c.qty - c.providedQty ? '#ff9a9d' : undefined }}>{fmtQty(avail(g, c.material))}</span> },
          ]} />
          <Section title="Special stock at vendor (MSLB)">
            <DataTable rows={g.stock.filter((s) => s.special === 'O')} rowKey={(s) => s.material + s.batch} empty="Nothing at the subcontractor." columns={[{ key: 'm', label: 'Material', render: (s) => s.material }, { key: 'b', label: 'Batch', render: (s) => s.batch }, { key: 'v', label: 'Vendor', render: (s) => s.specialVendor }, { key: 'q', label: 'Quantity', num: true, render: (s) => fmtQty(s.qty) }]} />
          </Section>
        </>
      )}
    </TxFrame>
  );
}

export function ML81N() {
  const g = useG((x) => x);
  const pos = g.pos.filter((p) => p.items[0].itemCategory === 'D' && p.items[0].sesValue < p.items[0].qty * p.items[0].netPrice);
  const [poNo, setPoNo] = useState(pos[0]?.number ?? '');
  const po = g.pos.find((p) => p.number === poNo);
  const it = po?.items[0];
  const shp = g.shipments.find((s) => s.po === poNo && s.kind === 'service');
  const [value, setValue] = useState<number | ''>(it ? it.qty * it.netPrice - it.sesValue : '');
  const [desc, setDesc] = useState('Torque-tool calibration, assembly stations 1–6');
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="ML81N" error={error} size="medium" footer={<><span className="hint">Accepting the sheet posts like a GR for the service.</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!po} onClick={() => po && submit({ type: 'CREATE_SES', po: po.number, item: it!.item, valueInr: Number(value), description: desc })}>Accept service entry sheet</button></>}>
      <div className="callout">Newer S/4HANA releases also offer <b>lean services</b> and the <b>Manage Service Entry Sheets</b> Fiori app; ML81N is the classic transaction.</div>
      {pos.length === 0 && <div className="callout warn">⚠ No open service PO. Create one in ME21N with item category D, account assignment K, cost centre 4100.</div>}
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <Field label="Purchase order" tech="EBELN">{(id) => <SelectF4 id={id} value={poNo} onChange={setPoNo} options={pos.map((p) => ({ value: p.number, label: `${vendorName(g, p.vendor)} · ${p.items[0].material}` }))} />}</Field>
        <Field label="Short text" tech="TXZ01">{(id) => <TextInput id={id} value={desc} onChange={setDesc} />}</Field>
        <Field label="Accepted value (₹)" tech="NETWR" required>{(id) => <NumInput id={id} value={value} onChange={setValue} />}</Field>
      </div>
      {shp && shp.stage !== 'gate' && shp.stage !== 'received' && <div className="callout warn">⏳ Technician visit planned {formatGameDateTime(shp.arriveAt)} — the work is not done yet.</div>}
      {shp && shp.stage === 'gate' && <div className="callout ok">✔ The provider reports the work as completed. Check and accept.</div>}
      <Section title="Accounting preview" extra={<Simplified />}><TAccountMini entries={[{ dr: `Cost-centre 4100 expense ${formatInr(Number(value) || 0)}`, cr: `GR/IR clearing ${formatInr(Number(value) || 0)}` }]} /></Section>
    </TxFrame>
  );
}

export function ME61() {
  const g = useG((x) => x);
  const rows = vendorEvaluation(g).filter((r) => g.vendorStats[r.vendor]);
  const chart = rows.map((r) => ({ name: r.name.split(' ')[0], Price: r.price, Quality: r.quality, Delivery: r.delivery, Service: r.service }));
  return (
    <TxFrame tcode="ME61" size="wide">
      <div className="surface" style={{ height: 260, padding: 12, marginBottom: 14 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chart}>
            <CartesianGrid stroke="#1e2b3a" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: '#9FB0C3', fontSize: 11 }} stroke="#263445" />
            <YAxis domain={[0, 100]} tick={{ fill: '#9FB0C3', fontSize: 11 }} stroke="#263445" />
            <Tooltip contentStyle={{ background: '#0F1722', border: '1px solid #263445', borderRadius: 8 }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="Price" fill="#06B6D4" radius={[3, 3, 0, 0]} />
            <Bar dataKey="Quality" fill="#F59E0B" radius={[3, 3, 0, 0]} />
            <Bar dataKey="Delivery" fill="#22C55E" radius={[3, 3, 0, 0]} />
            <Bar dataKey="Service" fill="#8B5CF6" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable rows={rows} rowKey={(r) => r.vendor} columns={[
        { key: 'v', label: 'Vendor', render: (r) => `${r.vendor} · ${r.name}` },
        { key: 'p', label: 'Price', num: true, render: (r) => r.price },
        { key: 'q', label: 'Quality', num: true, render: (r) => r.quality },
        { key: 'd', label: 'Delivery', num: true, render: (r) => r.delivery },
        { key: 's', label: 'Service', num: true, render: (r) => r.service },
        { key: 'o', label: 'Overall', num: true, render: (r) => <b style={{ color: r.overall >= 85 ? '#5ee0a6' : r.overall >= 70 ? '#ffbf66' : '#ff8a8e' }}>{r.overall}</b> },
      ]} />
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Scores come from your history: quality = accepted ÷ inspected quantity; delivery = on-time receipts; price = invoice variances; service = quotation replies, returns and late payments.</p>
    </TxFrame>
  );
}

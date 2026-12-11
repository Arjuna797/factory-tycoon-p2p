import { useState } from 'react';
import { Field, SelectF4, NumInput, DateInput, Section } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { StatusChip } from '../common/Chips';
import { useG } from '../hooks';
import { TxFrame, Kv, matOptions, fmtQty, useSubmit, todayOf, vendorOptions, vendorName } from './shared';
import { prValuationPriceInr, evaluateQuotes } from '@/domain/engine/pricing';
import { formatInr } from '@/domain/engine/money';
import { addDays, formatGameDateTime } from '@/domain/engine/simClock';
import { gameConfig } from '@/config/gameConfig';
import { purchasingGroups } from '@/domain/masterData/bom';
import type { AccountAssignment, ItemCategory, PurchaseRequisition, Sloc } from '@/domain/documents/types';

const slocOptions = [
  { value: 'RM01', label: 'Raw Material Store' },
  { value: 'LN01', label: 'Line-side' },
  { value: 'FG01', label: 'Finished Goods' },
];
const pgOptions = Object.entries(purchasingGroups).map(([value, label]) => ({ value, label }));

export function ME51N({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const today = todayOf(g);
  const initialMat = params?.material ?? 'RM-1001';
  const [mat, setMat] = useState(initialMat);
  const m = g.materials.find((x) => x.id === mat)!;
  const [qty, setQty] = useState<number | ''>(params?.qty ? Number(params.qty) : initialMat === 'RM-1001' ? 120_000 : '');
  const [date, setDate] = useState(addDays(today, m.plannedDeliveryDays || 3));
  const [sloc, setSloc] = useState<string>(initialMat === 'RM-1003' ? 'LN01' : 'RM01');
  const [pg, setPg] = useState<string>(m.purchasingGroup);
  const [acct, setAcct] = useState<AccountAssignment>('');
  const [cc, setCc] = useState('4100');
  const [cat, setCat] = useState<ItemCategory>('');
  const { error, submit } = useSubmit();
  const pickMaterial = (id: string) => {
    setMat(id);
    const mm = g.materials.find((x) => x.id === id)!;
    setPg(mm.purchasingGroup);
    setDate(addDays(today, mm.plannedDeliveryDays || 3));
    setAcct(mm.stocked ? '' : 'K');
    setCat(mm.type === 'DIEN' ? 'D' : '');
    setSloc(mm.stocked ? (id === 'RM-1003' ? 'LN01' : 'RM01') : '');
  };
  const price = prValuationPriceInr(g, mat);
  const value = typeof qty === 'number' ? price * qty : 0;
  const needsRelease = value > gameConfig.releaseThresholdInr;
  const save = () =>
    submit({ type: 'CREATE_PR', material: mat, qty: Number(qty), deliveryDate: date, sloc: (acct === 'K' ? '' : sloc) as Sloc | '', purchasingGroup: pg, accountAssignment: acct, costCenter: acct === 'K' ? cc : '', itemCategory: cat });
  return (
    <TxFrame tcode="ME51N" error={error} footer={<><span className="hint">Saving creates an EBAN record — no stock or accounting impact.</span><div style={{ flex: 1 }} /><button className="btn primary" onClick={save}>Save requisition</button></>}>
      <div className="obj-header">
        <Kv label="Document type">NB — Purchase requisition</Kv>
        <Kv label="Valuation price">{formatInr(price, { decimals: 2 })} / {m.baseUnit}</Kv>
        <Kv label="Total value">{formatInr(value, { compact: true })}</Kv>
        <Kv label="Release">{needsRelease ? '⚠ Required (> ₹10 lakh)' : 'Not required'}</Kv>
      </div>
      <Section title="Item overview">
        <div className="form-grid">
          <Field label="Material" tech="MATNR" required help="What to buy. F4 lists all materials.">{(id) => <SelectF4 id={id} value={mat} onChange={pickMaterial} options={matOptions(g, (x) => !['FG-3001', 'SF-2001'].includes(x))} />}</Field>
          <Field label="Quantity" tech="MENGE" required help={`Base unit ${m.baseUnit}. Tip: MD04 suggests ordering up to the maximum stock level.`} note={mat === 'RM-1001' ? 'Suggested: 1,20,000 EA (30 pallets × 4,000)' : undefined}>{(id) => <NumInput id={id} value={qty} onChange={setQty} />}</Field>
          <Field label="Delivery date" tech="EEIND" required help="When the material must be available at the plant.">{(id) => <DateInput id={id} value={date} onChange={setDate} min={today} />}</Field>
          <Field label="Plant" tech="WERKS" required>{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>1000</div>}</Field>
          {acct !== 'K' && <Field label="Storage location" tech="LGORT" required help="Where the goods will be stored on receipt.">{(id) => <SelectF4 id={id} value={sloc} onChange={setSloc} options={slocOptions} />}</Field>}
          <Field label="Purchasing group" tech="EKGRP" required help="The buyer team responsible.">{(id) => <SelectF4 id={id} value={pg} onChange={setPg} options={pgOptions} />}</Field>
          <Field label="Account assignment" tech="KNTTP" help="K = charge to a cost centre (no stock). Leave blank for stock material.">{(id) => <SelectF4 id={id} value={acct} onChange={(v) => setAcct(v as AccountAssignment)} options={[{ value: '', label: 'Stock (none)' }, { value: 'K', label: 'Cost centre' }]} />}</Field>
          {acct === 'K' && <Field label="Cost centre" tech="KOSTL" required>{(id) => <SelectF4 id={id} value={cc} onChange={setCc} options={[{ value: '4100', label: 'Assembly' }]} />}</Field>}
          <Field label="Item category" tech="PSTYP" help="D = service, L = subcontracting, blank = standard.">{(id) => <SelectF4 id={id} value={cat} onChange={(v) => setCat(v as ItemCategory)} options={[{ value: '', label: 'Standard' }, { value: 'D', label: 'Service' }]} />}</Field>
        </div>
      </Section>
    </TxFrame>
  );
}

function PrTable({ rows, selected, onSelect }: { rows: PurchaseRequisition[]; selected?: string; onSelect?: (n: string) => void }) {
  return (
    <DataTable
      rows={rows}
      rowKey={(r) => r.number}
      selected={selected}
      onRowClick={onSelect ? (r) => onSelect(r.number) : undefined}
      empty="No purchase requisitions."
      columns={[
        { key: 'n', label: 'Purch. req.', tech: 'BANFN', render: (r) => <span className="mono">{r.number}</span> },
        { key: 'm', label: 'Material', tech: 'MATNR', render: (r) => `${r.material} · ${r.description}` },
        { key: 'q', label: 'Quantity', tech: 'MENGE', num: true, render: (r) => `${fmtQty(r.qty)} ${r.unit}` },
        { key: 'd', label: 'Deliv. date', tech: 'LFDAT', render: (r) => r.deliveryDate },
        { key: 'v', label: 'Value', num: true, render: (r) => formatInr(r.qty * r.valuationPriceInr, { compact: true }) },
        { key: 'by', label: 'Created by', render: (r) => (r.createdBy === 'mrp' ? 'MRP' : 'Buyer') },
        { key: 's', label: 'Status', render: (r) => <StatusChip tone={r.status === 'ordered' ? 'ok' : r.released ? 'neutral' : 'warn'}>{r.status === 'open' ? 'Not released' : r.status === 'rfq' ? 'RFQ created' : r.status === 'ordered' ? `PO ${r.poNumber}` : 'Released'}</StatusChip> },
      ]}
    />
  );
}

export function ME54N() {
  const g = useG((x) => x);
  const pending = g.prs.filter((p) => p.releaseRequired && !p.released);
  const [sel, setSel] = useState(pending[0]?.number ?? '');
  const pr = g.prs.find((p) => p.number === sel);
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="ME54N" error={error} footer={<><span className="hint">Release code P1 — Plant Head. Value-based release strategy (&gt; ₹10 lakh).</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!pr || pr.released} onClick={() => pr && submit({ type: 'RELEASE_PR', number: pr.number })}>Release</button></>}>
      {pending.length === 0 && <div className="callout ok">✔ No requisitions are waiting for release.</div>}
      {pr && (
        <div className="obj-header">
          <Kv label="Requisition">{pr.number}</Kv>
          <Kv label="Material">{pr.material}</Kv>
          <Kv label="Quantity">{fmtQty(pr.qty)} {pr.unit}</Kv>
          <Kv label="Value">{formatInr(pr.qty * pr.valuationPriceInr)}</Kv>
          <Kv label="Release strategy">S1 · code P1 {pr.released ? '✔ released' : '— pending'}</Kv>
        </div>
      )}
      <PrTable rows={g.prs.filter((p) => p.releaseRequired)} selected={sel} onSelect={setSel} />
    </TxFrame>
  );
}

export function ME5A() {
  const g = useG((x) => x);
  return (
    <TxFrame tcode="ME5A">
      <PrTable rows={[...g.prs].reverse()} />
    </TxFrame>
  );
}

// ───────────────────────── Sourcing ─────────────────────────

export function ME41() {
  const g = useG((x) => x);
  const candidates = g.prs.filter((p) => p.released && (p.status === 'released' || p.status === 'rfq'));
  const [prNo, setPrNo] = useState(candidates[0]?.number ?? '');
  const pr = g.prs.find((p) => p.number === prNo);
  const possible = pr ? g.vendors.filter((v) => g.infoRecords.some((i) => i.vendor === v.id && i.material === pr.material) || g.sourceList.some((s) => s.vendor === v.id && s.material === pr.material)) : [];
  const [vendors, setVendors] = useState<string[]>(possible.map((v) => v.id));
  const [deadline, setDeadline] = useState(addDays(todayOf(g), 5));
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="ME41" error={error} footer={<><span className="hint">One RFQ per vendor (document category A). Replies arrive in your inbox.</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!pr} onClick={() => submit({ type: 'CREATE_RFQ', prNumber: prNo, vendors, deadline })}>Create RFQs</button></>}>
      {candidates.length === 0 && <div className="callout warn">⚠ No released requisition is available. Create one in ME51N and release it in ME54N.</div>}
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Reference: purchase requisition" tech="BANFN" required>{(id) => <SelectF4 id={id} value={prNo} onChange={(v) => { setPrNo(v); setVendors([]); }} options={candidates.map((p) => ({ value: p.number, label: `${p.material} · ${fmtQty(p.qty)} ${p.unit}` }))} placeholder="(select)" />}</Field>
        <Field label="Quotation deadline" tech="ANGDT" required>{(id) => <DateInput id={id} value={deadline} onChange={setDeadline} />}</Field>
        <Field label="RFQ type" tech="BSART">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>AN — Request for quotation</div>}</Field>
      </div>
      {pr && (
        <Section title="Vendors to invite">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {possible.map((v) => {
              const sent = g.rfqs.some((r) => r.prNumber === pr.number && r.vendor === v.id);
              return (
                <label key={v.id} className="check surface" style={{ padding: 10 }}>
                  <input type="checkbox" disabled={sent} checked={sent || vendors.includes(v.id)} onChange={(e) => setVendors((s) => (e.target.checked ? [...s, v.id] : s.filter((x) => x !== v.id)))} />
                  <span className="mono">{v.id}</span> {v.name} <span className="muted">· {v.country} · {v.currency}</span> {sent && <span className="chip ok">RFQ sent</span>}
                </label>
              );
            })}
          </div>
        </Section>
      )}
    </TxFrame>
  );
}

export function ME47({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const open = g.rfqs.filter((r) => r.status !== 'rejected' && r.status !== 'accepted');
  const [rfqNo, setRfqNo] = useState(params?.rfq || open.find((r) => r.replyReceived && !r.quotation)?.number || open[0]?.number || '');
  const rfq = g.rfqs.find((r) => r.number === rfqNo);
  const reply = g.inbox.find((m) => m.kind === 'quotation' && m.ref === rfqNo);
  const [price, setPrice] = useState<number | ''>(rfq?.quotation?.price ?? '');
  const [lead, setLead] = useState<number | ''>(rfq?.quotation?.leadDays ?? '');
  const [inco, setInco] = useState(rfq?.quotation?.incoterms ?? '');
  const { error, submit } = useSubmit();
  const copy = () => {
    if (!reply?.data) return;
    setPrice(Number(reply.data.price));
    setLead(Number(reply.data.leadDays));
    setInco(String(reply.data.incoterms));
  };
  return (
    <TxFrame tcode="ME47" error={error} footer={<><div style={{ flex: 1 }} /><button className="btn primary" disabled={!rfq} onClick={() => rfq && submit({ type: 'MAINTAIN_QUOTATION', rfq: rfq.number, price: Number(price), leadDays: Number(lead), incoterms: inco }, { close: false })}>Save quotation</button></>}>
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="RFQ" tech="EBELN" required>{(id) => <SelectF4 id={id} value={rfqNo} onChange={(v) => { setRfqNo(v); setPrice(''); setLead(''); setInco(''); }} options={open.map((r) => ({ value: r.number, label: `${r.vendor} · ${vendorName(g, r.vendor)}`, hint: r.quotation ? 'quoted' : r.replyReceived ? 'reply in inbox' : 'waiting' }))} placeholder="(select)" />}</Field>
      </div>
      {rfq && !rfq.replyReceived && <div className="callout warn">⏳ {vendorName(g, rfq.vendor)} has not replied yet. Expected {formatGameDateTime(rfq.replyAt)} — use <b>Next event</b> in the top bar to fast-forward.</div>}
      {reply && (
        <div className="callout">
          <div style={{ flex: 1 }}>
            <b>Vendor reply ({reply.from})</b>
            <div className="muted" style={{ marginTop: 4 }}>{reply.body}</div>
          </div>
          <button className="btn sm secondary" onClick={copy}>Copy values</button>
        </div>
      )}
      {rfq?.replyReceived && (
        <div className="form-grid">
          <Field label={`Net price (${g.vendors.find((v) => v.id === rfq.vendor)?.currency})`} tech="NETPR" required>{(id) => <NumInput id={id} value={price} onChange={setPrice} step={0.01} />}</Field>
          <Field label="Delivery time (days)" tech="APLFZ" required>{(id) => <NumInput id={id} value={lead} onChange={setLead} />}</Field>
          <Field label="Incoterms" tech="INCO1" required>{(id) => <SelectF4 id={id} value={inco} onChange={setInco} placeholder="(select)" options={[{ value: 'FOB', label: 'Free on board' }, { value: 'CIF', label: 'Cost, insurance & freight' }, { value: 'EXW', label: 'Ex works' }, { value: 'DAP', label: 'Delivered at place' }]} />}</Field>
        </div>
      )}
      <Section title="All RFQs">
        <DataTable rows={g.rfqs} rowKey={(r) => r.number} selected={rfqNo} onRowClick={(r) => setRfqNo(r.number)} columns={[
          { key: 'n', label: 'RFQ', tech: 'EBELN', render: (r) => <span className="mono">{r.number}</span> },
          { key: 'v', label: 'Vendor', render: (r) => vendorName(g, r.vendor) },
          { key: 'q', label: 'Quotation', num: true, render: (r) => (r.quotation ? `${r.quotation.currency} ${r.quotation.price}` : '—') },
          { key: 's', label: 'Status', render: (r) => r.status },
        ]} />
      </Section>
    </TxFrame>
  );
}

export function ME49() {
  const g = useG((x) => x);
  const prsWithRfq = g.prs.filter((p) => g.rfqs.some((r) => r.prNumber === p.number));
  const [prNo, setPrNo] = useState(prsWithRfq[prsWithRfq.length - 1]?.number ?? '');
  const rfqs = g.rfqs.filter((r) => r.prNumber === prNo);
  const evals = evaluateQuotes(g, rfqs);
  const { error, submit } = useSubmit();
  const decided = rfqs.some((r) => r.status === 'accepted');
  const unquoted = rfqs.filter((r) => !r.quotation);
  return (
    <TxFrame tcode="ME49" size="wide" error={error}>
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Requisition / collective number" tech="SUBMI">{(id) => <SelectF4 id={id} value={prNo} onChange={setPrNo} options={prsWithRfq.map((p) => ({ value: p.number, label: `${p.material} · ${fmtQty(p.qty)}` }))} placeholder="(select)" />}</Field>
        <Field label="Exchange rate" tech="KURSF">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>1 USD = ₹{g.usdInr.toFixed(2)}</div>}</Field>
      </div>
      {unquoted.length > 0 && <div className="callout warn">⚠ {unquoted.length} RFQ(s) not yet quoted — maintain them in ME47 first.</div>}
      <div className="callout">
        Effective price per cell = <b>landed cost</b> (price × rate + estimated freight + customs duty 7.5%) + <b>quality risk</b> (landed × historical rejection rate) + <b>lead-time risk</b> (₹0.25 per day beyond the planned 35 days). Lowest evaluated price ranks first.
      </div>
      <DataTable
        rows={evals}
        rowKey={(r) => r.rfq}
        columns={[
          { key: 'rank', label: 'Rank', render: (r) => <b style={{ color: r.rank === 1 ? '#5ee0a6' : undefined }}>#{r.rank}</b> },
          { key: 'v', label: 'Vendor', render: (r) => `${r.vendor} · ${vendorName(g, r.vendor)}` },
          { key: 'p', label: 'Price (USD)', tech: 'NETPR', num: true, render: (r) => r.priceUsd.toFixed(2) },
          { key: 'u', label: 'Unit ₹', num: true, render: (r) => r.unitInr.toFixed(2) },
          { key: 'f', label: '+ Freight', num: true, render: (r) => r.freightInr.toFixed(2) },
          { key: 'd', label: '+ Duty', num: true, render: (r) => r.dutyInr.toFixed(2) },
          { key: 'l', label: 'Landed ₹', num: true, render: (r) => <b>{r.landedInr.toFixed(2)}</b> },
          { key: 'qr', label: 'Quality risk', num: true, render: (r) => `${r.qualityRiskInr.toFixed(2)} (${r.rejectRatePct}%)` },
          { key: 'lr', label: 'Lead risk', num: true, render: (r) => r.leadRiskInr.toFixed(2) },
          { key: 'e', label: 'Evaluated ₹', num: true, render: (r) => <b style={{ color: r.rank === 1 ? '#5ee0a6' : undefined }}>{r.evaluatedInr.toFixed(2)}</b> },
          { key: 'lt', label: 'Lead time', num: true, render: (r) => `${r.leadDays} d` },
          { key: 's', label: 'Vendor score', num: true, render: (r) => r.vendorScore },
          { key: 'a', label: '', render: (r) => (decided ? (rfqs.find((x) => x.number === r.rfq)?.status === 'accepted' ? <span className="chip ok">✔ Accepted</span> : <span className="chip">Rejected</span>) : <button className="btn sm primary" onClick={() => submit({ type: 'SELECT_QUOTATION', rfq: r.rfq })}>Accept</button>) },
        ]}
      />
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Vendors: {vendorOptions(g, (id) => rfqs.some((r) => r.vendor === id)).map((o) => o.label).join(' vs ')}. Accepting a quotation updates the info record and sends rejection output to the others.</p>
    </TxFrame>
  );
}

import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Field, SelectF4, NumInput, DateInput, Section, Tabs, TextInput } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { StatusChip, Simplified } from '../common/Chips';
import { useG } from '../hooks';
import { TxFrame, Kv, matOptions, vendorOptions, vendorName, fmtQty, useSubmit, todayOf } from './shared';
import { findInfoRecord, poValueInr, suggestedConditions } from '@/domain/engine/pricing';
import { formatInr, formatAmount } from '@/domain/engine/money';
import { addDays, dateOf, formatGameDateTime } from '@/domain/engine/simClock';
import { paymentTermsInfo } from '@/domain/masterData/vendors';
import { purchasingGroups } from '@/domain/masterData/bom';
import { gameConfig } from '@/config/gameConfig';
import { useUi } from '@/state/uiStore';
import type { AccountAssignment, GameState, ItemCategory, PurchaseOrder, Sloc } from '@/domain/documents/types';

const pgOptions = Object.entries(purchasingGroups).map(([value, label]) => ({ value, label }));

export function ME21N({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const today = todayOf(g);
  const story = g.mode === 'story';
  const ch = g.story.chapter;
  const acceptedRfqs = g.rfqs.filter((r) => r.status === 'accepted' && g.prs.find((p) => p.number === r.prNumber)?.status !== 'ordered');
  const openPrs = g.prs.filter((p) => p.released && p.status !== 'ordered');
  const [ref, setRef] = useState<string>(params?.ref ?? (acceptedRfqs[0] ? `RFQ:${acceptedRfqs[0].number}` : openPrs[0] ? `PR:${openPrs[0].number}` : ''));
  const [tab, setTab] = useState<'items' | 'cond' | 'sched' | 'texts'>('items');
  const [vendor, setVendor] = useState('');
  const [mat, setMat] = useState('');
  const [qty, setQty] = useState<number | ''>('');
  const [price, setPrice] = useState<number | ''>('');
  const [sloc, setSloc] = useState('RM01');
  const [date, setDate] = useState(addDays(today, 5));
  const [cat, setCat] = useState<ItemCategory>('');
  const [acct, setAcct] = useState<AccountAssignment>('');
  const [pg, setPg] = useState('001');
  const [incoPlace, setIncoPlace] = useState('');
  const [freight, setFreight] = useState<number | ''>('');
  const [customs, setCustoms] = useState<number | ''>('');
  const [prNo, setPrNo] = useState<string | undefined>();
  const [rfqNo, setRfqNo] = useState<string | undefined>();
  const [text, setText] = useState('');
  const [adopted, setAdopted] = useState('');
  const { error, submit } = useSubmit();
  const v = g.vendors.find((x) => x.id === vendor);
  const isImport = v ? v.country !== 'IN' : false;

  const adopt = (key: string) => {
    setRef(key);
    const [kind, num] = key.split(':');
    if (kind === 'RFQ') {
      const r = g.rfqs.find((x) => x.number === num)!;
      const pr = g.prs.find((p) => p.number === r.prNumber)!;
      const vv = g.vendors.find((x) => x.id === r.vendor)!;
      setVendor(r.vendor);
      setMat(pr.material);
      setQty(pr.qty);
      setPrice(r.quotation?.price ?? '');
      setSloc(pr.sloc || 'RM01');
      setDate(pr.deliveryDate);
      setPg(pr.purchasingGroup);
      setPrNo(pr.number);
      setRfqNo(r.number);
      setCat('');
      setAcct('');
      setIncoPlace(vv.country !== 'IN' ? vv.city : 'Pune');
      if (vv.country !== 'IN') {
        const c = suggestedConditions(pr.qty, r.quotation?.price ?? 0, g.usdInr);
        setFreight(c.freight);
        setCustoms(c.customs);
      }
    } else if (kind === 'PR') {
      const pr = g.prs.find((p) => p.number === num)!;
      const src = g.sourceList.find((s) => s.material === pr.material && s.fixed) ?? g.sourceList.find((s) => s.material === pr.material);
      const rec = g.infoRecords.find((i) => i.material === pr.material && (!src || i.vendor === src.vendor));
      setVendor(rec?.vendor ?? src?.vendor ?? '');
      setMat(pr.material);
      setQty(pr.qty);
      setPrice(rec?.price ?? '');
      setSloc(pr.sloc || 'RM01');
      setDate(pr.deliveryDate);
      setPg(pr.purchasingGroup);
      setPrNo(pr.number);
      setRfqNo(undefined);
      setCat(pr.itemCategory);
      setAcct(pr.accountAssignment);
      setIncoPlace('Pune');
    }
    setAdopted(`Adopted ${kind === 'RFQ' ? 'quotation' : 'requisition'} ${num} — vendor, material, quantity, price and dates copied.`);
  };

  const pickVendor = (id: string) => {
    setVendor(id);
    const rec = mat ? findInfoRecord(g, id, mat) : g.infoRecords.find((i) => i.vendor === id);
    if (rec) {
      if (!mat) setMat(rec.material);
      setPrice(rec.price);
      const m = g.materials.find((x) => x.id === rec.material);
      if (m?.type === 'HALB') setCat('L');
      if (m?.type === 'DIEN') {
        setCat('D');
        setAcct('K');
      }
      if (m && !m.stocked) setAcct('K');
    }
  };
  const proposeConditions = () => {
    const c = suggestedConditions(Number(qty) || 0, Number(price) || 0, g.usdInr);
    setFreight(c.freight);
    setCustoms(c.customs);
  };
  const goods = (Number(qty) || 0) * (Number(price) || 0);
  const goodsInr = v?.currency === 'USD' ? goods * g.usdInr : goods;
  const dcInr = isImport ? (Number(freight) || 0) + (Number(customs) || 0) : 0;
  const total = goodsInr + dcInr;
  const needsRelease = total > gameConfig.releaseThresholdInr;
  const save = () =>
    submit({
      type: 'CREATE_PO',
      input: {
        vendor, currency: v?.currency ?? 'INR', incoterms: v?.incoterms ?? '', incotermsPlace: incoPlace, purchasingGroup: pg,
        items: [{ material: mat, qty: Number(qty), netPrice: Number(price), sloc: (acct === 'K' || cat === 'D' ? '' : sloc) as Sloc | '', deliveryDate: date, prNumber: prNo, rfqNumber: rfqNo, itemCategory: cat, accountAssignment: acct, costCenter: acct === 'K' ? '4100' : '' }],
        freightInr: isImport ? Number(freight) : undefined, customsInr: isImport ? Number(customs) : undefined, forwarder: isImport ? 'V-100007' : undefined, grBasedIv: true,
      },
    });
  const comps = cat === 'L' && mat === 'SF-2001' ? [{ m: 'RM-1001', q: 180 * (Number(qty) || 0) }, { m: 'RM-1002', q: Number(qty) || 0 }] : [];
  return (
    <TxFrame tcode="ME21N" size="wide" error={error} footer={<><span className="hint">A PO is a commitment — <b>no accounting entry</b> is posted.</span><div style={{ flex: 1 }} /><button className="btn primary" onClick={save} disabled={!vendor || !mat}>Save purchase order</button></>}>
      <Section title="Document overview — adopt a reference">
        <div className="form-grid">
          <Field label="Reference (quotation or requisition)" help="Adopting copies vendor, material, quantity, price and dates. You can also enter everything manually.">
            {(id) => (
              <SelectF4 id={id} value={ref} onChange={adopt} placeholder="(manual entry)" options={[...acceptedRfqs.map((r) => ({ value: `RFQ:${r.number}`, label: `Quotation ${r.vendor}`, hint: `PR ${r.prNumber}` })), ...openPrs.filter((p) => !acceptedRfqs.some((r) => r.prNumber === p.number)).map((p) => ({ value: `PR:${p.number}`, label: `PR ${p.material} · ${fmtQty(p.qty)}` }))]} />
            )}
          </Field>
        </div>
        {adopted && <div className="callout ok" style={{ marginTop: 10 }}>✔ {adopted}</div>}
      </Section>
      <div className="obj-header">
        <Kv label="Doc. type (BSART)">NB — Standard PO</Kv>
        <Kv label="Vendor">{v ? `${v.id} · ${v.name}` : '—'}</Kv>
        <Kv label="Currency">{v?.currency ?? '—'}{v?.currency === 'USD' ? ` @ ₹${g.usdInr.toFixed(2)}` : ''}</Kv>
        <Kv label="Payment terms">{v ? paymentTermsInfo[v.paymentTerms].label : '—'}</Kv>
        <Kv label="Total (INR)">{formatInr(total, { compact: true })}</Kv>
        <Kv label="Release">{needsRelease ? '⚠ Required (ME29N)' : 'Not required'}</Kv>
      </div>
      <Section title="Header">
        <div className="form-grid">
          <Field label="Vendor" tech="LIFNR" required help="Supplier. Must be a valid source (source list / info record).">{(id) => <SelectF4 id={id} value={vendor} onChange={pickVendor} placeholder="(select)" options={vendorOptions(g, (x) => x !== 'V-100007')} />}</Field>
          <Field label="Purchasing group" tech="EKGRP" required>{(id) => <SelectF4 id={id} value={pg} onChange={setPg} options={pgOptions} />}</Field>
          <Field label="Incoterms" tech="INCO1 / INCO2" help="FOB = vendor delivers on board at the named port; buyer pays sea freight.">{(id) => <div style={{ display: 'flex', gap: 6 }}><div className="input mono" style={{ width: 70, display: 'flex', alignItems: 'center' }}>{v?.incoterms ?? '—'}</div><TextInput id={id} value={incoPlace} onChange={setIncoPlace} placeholder="Place, e.g. Shenzhen" /></div>}</Field>
          <Field label="GR-based invoice verification" tech="WEBRE">{() => <div className="input" style={{ display: 'flex', alignItems: 'center' }}>✔ Active</div>}</Field>
        </div>
      </Section>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'items', label: 'Item overview' }, { id: 'cond', label: 'Conditions' }, { id: 'sched', label: 'Delivery schedule' }, { id: 'texts', label: 'Texts' }]} />
      {tab === 'items' && (
        <div className="form-grid">
          <Field label="Material" tech="MATNR" required>{(id) => <SelectF4 id={id} value={mat} onChange={(m) => { setMat(m); if (vendor) { const r = findInfoRecord(g, vendor, m); if (r) setPrice(r.price); } }} placeholder="(select)" options={matOptions(g, (x) => x !== 'FG-3001')} />}</Field>
          <Field label="PO quantity" tech="MENGE" required>{(id) => <NumInput id={id} value={qty} onChange={setQty} />}</Field>
          <Field label={`Net price (${v?.currency ?? 'INR'})`} tech="NETPR" required help="Proposed from the quotation or the info record.">{(id) => <NumInput id={id} value={price} onChange={setPrice} step={0.01} />}</Field>
          <Field label="Delivery date" tech="EINDT" required>{(id) => <DateInput id={id} value={date} onChange={setDate} />}</Field>
          <Field label="Item category" tech="PSTYP" help="L = subcontracting (Ch. 9), D = service (Ch. 10).">{(id) => <SelectF4 id={id} value={cat} onChange={(x) => setCat(x as ItemCategory)} options={[{ value: '', label: 'Standard' }, ...(!story || ch >= 9 ? [{ value: 'L', label: 'Subcontracting' }] : []), ...(!story || ch >= 10 ? [{ value: 'D', label: 'Service' }] : [])]} />}</Field>
          <Field label="Account assignment" tech="KNTTP" help="K = cost centre 4100 (Ch. 10).">{(id) => <SelectF4 id={id} value={acct} onChange={(x) => setAcct(x as AccountAssignment)} options={[{ value: '', label: 'Stock' }, ...(!story || ch >= 10 ? [{ value: 'K', label: 'Cost centre 4100' }] : [])]} />}</Field>
          {acct !== 'K' && cat !== 'D' && <Field label="Storage location" tech="LGORT" required>{(id) => <SelectF4 id={id} value={sloc} onChange={setSloc} options={[{ value: 'RM01', label: 'Raw Material Store' }, { value: 'LN01', label: 'Line-side' }]} />}</Field>}
          <Field label="Reference PR / RFQ" tech="BANFN / ANFNR">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>{prNo ?? '—'} / {rfqNo ?? '—'}</div>}</Field>
          {comps.length > 0 && (
            <div className="callout" style={{ gridColumn: '1 / -1' }}>
              Components to provide (from BOM → RESB): {comps.map((c) => `${fmtQty(c.q)} × ${c.m}`).join(' + ')}. The subcontractor is paid only the processing fee per pack.
            </div>
          )}
        </div>
      )}
      {tab === 'cond' && (
        <>
          <DataTable
            rows={[{ k: 'PB00', l: 'Gross price', a: goods, c: v?.currency ?? 'INR', vend: vendor }, ...(isImport ? [{ k: 'FRB1', l: 'Freight (value)', a: Number(freight) || 0, c: 'INR', vend: 'V-100007' }, { k: 'ZCUS', l: 'Customs duty (illustrative)', a: Number(customs) || 0, c: 'INR', vend: 'V-100007' }] : [])]}
            rowKey={(r) => r.k}
            columns={[
              { key: 'k', label: 'Condition type', tech: 'KSCHL', render: (r) => <span className="mono">{r.k}</span> },
              { key: 'l', label: 'Name', render: (r) => r.l },
              { key: 'a', label: 'Amount', tech: 'KBETR', num: true, render: (r) => formatAmount(r.a, r.c as 'INR' | 'USD') },
              { key: 'v', label: 'Condition vendor', tech: 'LIFNR', render: (r) => (r.vend ? `${r.vend} · ${vendorName(g, r.vend)}` : '—') },
            ]}
          />
          {isImport ? (
            <div className="form-grid" style={{ marginTop: 12 }}>
              <Field label="FRB1 freight (₹)" tech="KBETR" required help="Planned delivery cost: ocean freight + road haulage, invoiced later by the forwarder.">{(id) => <NumInput id={id} value={freight} onChange={setFreight} />}</Field>
              <Field label="ZCUS customs duty (₹)" tech="KBETR" required help="Illustrative custom condition: 7.5% of assessable value.">{(id) => <NumInput id={id} value={customs} onChange={setCustoms} />}</Field>
              <Field label="Condition vendor" tech="LIFNR">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>V-100007 · BlueWave Logistics</div>}</Field>
              <div className="field"><label>&nbsp;</label><button className="btn secondary" onClick={proposeConditions}>Propose delivery costs</button></div>
            </div>
          ) : (
            <p className="muted" style={{ marginTop: 10 }}>Domestic vendor: delivered at place (DAP) — no separate delivery costs.</p>
          )}
        </>
      )}
      {tab === 'sched' && <DataTable rows={[{ d: date, q: qty }]} rowKey={() => 's1'} columns={[{ key: 'l', label: 'Schedule line', tech: 'ETENR', render: () => '1' }, { key: 'd', label: 'Delivery date', tech: 'EINDT', render: (r) => r.d }, { key: 'q', label: 'Scheduled qty', tech: 'MENGE', num: true, render: (r) => fmtQty(Number(r.q) || 0) }]} />}
      {tab === 'texts' && <Field label="Header text" tech="TDLINE">{(id) => <textarea id={id} className="input" style={{ height: 90, padding: 10 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Pack cells in 4,000-unit pallets, label with batch number." />}</Field>}
    </TxFrame>
  );
}

function PoTable({ rows, g, selected, onSelect }: { rows: PurchaseOrder[]; g: GameState; selected?: string; onSelect?: (n: string) => void }) {
  return (
    <DataTable
      rows={rows}
      rowKey={(p) => p.number}
      selected={selected}
      onRowClick={onSelect ? (p) => onSelect(p.number) : undefined}
      empty="No purchasing documents."
      columns={[
        { key: 'n', label: 'Purch. doc.', tech: 'EBELN', render: (p) => <span className="mono">{p.number}</span> },
        { key: 't', label: 'Type', tech: 'BSART', render: (p) => p.kind },
        { key: 'v', label: 'Vendor', render: (p) => vendorName(g, p.vendor) },
        { key: 'm', label: 'Material', render: (p) => `${p.items[0].material}${p.items[0].itemCategory ? ` (${p.items[0].itemCategory})` : ''}` },
        { key: 'q', label: 'Qty', num: true, render: (p) => fmtQty(p.items[0].qty) },
        { key: 'val', label: 'Value', num: true, render: (p) => formatInr(poValueInr(p), { compact: true }) },
        { key: 'gr', label: 'GR', num: true, render: (p) => fmtQty(p.items[0].grQty - p.items[0].returnedQty) },
        { key: 'ir', label: 'IR', num: true, render: (p) => fmtQty(p.items[0].invoicedQty) },
        { key: 's', label: 'Status', render: (p) => <StatusChip tone={p.releaseRequired && !p.released ? 'warn' : p.outputSent ? 'ok' : 'neutral'}>{p.releaseRequired && !p.released ? 'Awaiting release' : p.outputSent ? 'Sent' : 'Released'}</StatusChip> },
      ]}
    />
  );
}

export function ME29N() {
  const g = useG((x) => x);
  const pending = g.pos.filter((p) => p.releaseRequired && !p.released);
  const [sel, setSel] = useState(pending[0]?.number ?? '');
  const po = g.pos.find((p) => p.number === sel);
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="ME29N" error={error} size="wide" footer={<><span className="hint">Release code P1 — Plant Head.</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!po || po.released} onClick={() => po && submit({ type: 'RELEASE_PO', number: po.number })}>Release PO</button></>}>
      {pending.length === 0 && <div className="callout ok">✔ No purchase orders waiting for release.</div>}
      {po && <div className="obj-header"><Kv label="PO">{po.number}</Kv><Kv label="Vendor">{vendorName(g, po.vendor)}</Kv><Kv label="Value">{formatInr(poValueInr(po))}</Kv><Kv label="Status">{po.released ? '✔ Released' : 'Blocked — release pending'}</Kv></div>}
      <PoTable rows={g.pos.filter((p) => p.releaseRequired)} g={g} selected={sel} onSelect={setSel} />
    </TxFrame>
  );
}

export function ME9F() {
  const g = useG((x) => x);
  const ready = g.pos.filter((p) => p.kind === 'NB' && !p.outputSent && (!p.releaseRequired || p.released) && p.items[0].itemCategory !== 'L');
  const blocked = g.pos.filter((p) => p.kind === 'NB' && !p.outputSent && p.releaseRequired && !p.released);
  const [sel, setSel] = useState(ready[0]?.number ?? '');
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="ME9F" error={error} size="wide" footer={<><span className="hint">Output type NEU · medium: EDI / e-mail</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!sel} onClick={() => submit({ type: 'SEND_PO', number: sel })}>Transmit output</button></>}>
      {blocked.length > 0 && <div className="callout warn">⚠ {blocked.length} PO(s) cannot be sent until released in ME29N: {blocked.map((b) => b.number).join(', ')}</div>}
      {ready.length === 0 && <div className="callout">No purchase orders are waiting for output.</div>}
      <PoTable rows={ready} g={g} selected={sel} onSelect={setSel} />
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Subcontracting POs are transmitted together with the components (ME2O). Scheduling agreements use delivery schedules (ME38).</p>
    </TxFrame>
  );
}

export function ShipmentTracker({ po }: { po: string }) {
  const g = useG((x) => x);
  const shp = [...g.shipments].reverse().find((s) => s.po === po);
  if (!shp) return <p className="muted">No inbound shipment yet (PO not transmitted, or goods are provided by components/services).</p>;
  const stages = shp.kind === 'import' ? ['preparing', 'sea', 'port', 'road', 'gate', 'received'] : ['preparing', 'road', 'gate', 'received'];
  const idx = stages.indexOf(shp.stage);
  const labels: Record<string, string> = { preparing: shp.kind === 'service' ? 'Scheduled' : 'Vendor preparing', sea: 'At sea', port: 'Nhava Sheva port', road: shp.kind === 'service' ? 'Technician en route' : 'Truck to Pune', gate: shp.kind === 'service' ? 'Work completed' : 'At the gate', received: shp.kind === 'service' ? 'SES accepted' : 'Received' };
  return (
    <div>
      <div className="steps">
        {stages.map((s, i) => (
          <div key={s} className={`st ${i === idx ? 'on' : i < idx ? 'done' : ''}`}>
            <i>{i < idx ? '✓' : i + 1}</i>
            {labels[s]}
          </div>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 13 }}>
        Shipment {shp.id} · {fmtQty(shp.qty)} units · departs {formatGameDateTime(shp.departAt)} · ETA {formatGameDateTime(shp.arriveAt)}
        {shp.delayDays ? <b style={{ color: '#ffbf66' }}> · delayed {shp.delayDays} days ({shp.events.join(', ')})</b> : null}
      </p>
      {shp.kind === 'import' && <button className="btn sm secondary" onClick={() => useUi.getState().openView('map', po)}>Open world map tracker</button>}
    </div>
  );
}

export function ME23N({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const [sel, setSel] = useState(params?.po ?? g.story.storyPo ?? g.pos[g.pos.length - 1]?.number ?? '');
  const [tab, setTab] = useState<'items' | 'cond' | 'hist' | 'ship' | 'status'>('ship');
  const po = g.pos.find((p) => p.number === sel);
  const history = useMemo(() => {
    if (!po) return [];
    const rows: { t: string; doc: string; date: string; mv: string; qty: number; amount: string }[] = [];
    for (const m of g.matDocs) for (const it of m.items) if (it.po === po.number) rows.push({ t: it.movementType === '543' ? 'Consumption' : 'Goods receipt', doc: m.number, date: m.postingDate, mv: it.movementType, qty: it.qty, amount: formatInr(it.valueInr) });
    for (const i of g.invoices) for (const it of i.items) if (it.po === po.number) rows.push({ t: it.deliveryCost ? `Delivery cost ${it.deliveryCost}` : 'Invoice receipt', doc: i.number, date: i.postingDate, mv: '', qty: it.qty, amount: formatAmount(it.amount, i.currency) });
    for (const s of g.ses) if (s.po === po.number) rows.push({ t: 'Service entry', doc: s.number, date: dateOf(s.createdAt), mv: '', qty: 1, amount: formatInr(s.valueInr) });
    return rows;
  }, [g, po]);
  return (
    <TxFrame tcode="ME23N" size="wide" footer={po ? <><button className="btn secondary" onClick={() => useUi.getState().openView('docflow', po.number)}>Document flow</button><div style={{ flex: 1 }} /></> : undefined}>
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Purchasing document" tech="EBELN">{(id) => <SelectF4 id={id} value={sel} onChange={setSel} placeholder="(select)" options={[...g.pos].reverse().map((p) => ({ value: p.number, label: `${p.kind} · ${vendorName(g, p.vendor)} · ${p.items[0].material}` }))} />}</Field>
      </div>
      {po && (
        <>
          <div className="obj-header">
            <Kv label="PO">{po.number}</Kv>
            <Kv label="Vendor">{vendorName(g, po.vendor)}</Kv>
            <Kv label="Value">{formatInr(poValueInr(po))}</Kv>
            <Kv label="Incoterms">{po.incoterms} {po.incotermsPlace}</Kv>
            <Kv label="Exchange rate">{po.currency === 'USD' ? `₹${po.exchangeRate.toFixed(2)}` : '—'}</Kv>
          </div>
          <Tabs value={tab} onChange={setTab} tabs={[{ id: 'ship', label: 'Shipment / ETA' }, { id: 'items', label: 'Items' }, { id: 'cond', label: 'Conditions' }, { id: 'hist', label: 'PO history (EKBE)' }, { id: 'status', label: 'Status' }]} />
          {tab === 'ship' && <ShipmentTracker po={po.number} />}
          {tab === 'items' && <DataTable rows={po.items} rowKey={(i) => String(i.item)} columns={[
            { key: 'i', label: 'Item', tech: 'EBELP', render: (i) => i.item },
            { key: 'm', label: 'Material', render: (i) => `${i.material} · ${i.description}` },
            { key: 'q', label: 'Qty', num: true, render: (i) => fmtQty(i.qty) },
            { key: 'p', label: 'Net price', num: true, render: (i) => formatAmount(i.netPrice, i.currency, 4) },
            { key: 'c', label: 'Cat.', render: (i) => i.itemCategory || '—' },
            { key: 'a', label: 'Acct.', render: (i) => i.accountAssignment || '—' },
            { key: 'gr', label: 'GR qty', num: true, render: (i) => fmtQty(i.grQty) },
            { key: 'ret', label: 'Returned', num: true, render: (i) => fmtQty(i.returnedQty) },
            { key: 'ir', label: 'Invoiced', num: true, render: (i) => fmtQty(i.invoicedQty) },
          ]} />}
          {tab === 'cond' && <DataTable rows={po.conditions} rowKey={(c) => c.type + c.label} columns={[{ key: 't', label: 'Type', render: (c) => <span className="mono">{c.type}</span> }, { key: 'l', label: 'Name', render: (c) => c.label }, { key: 'a', label: 'Amount', num: true, render: (c) => formatAmount(c.amount, c.currency) }, { key: 'v', label: 'Vendor', render: (c) => c.vendor ?? po.vendor }]} />}
          {tab === 'hist' && <DataTable rows={history} rowKey={(r) => r.doc + r.mv + r.qty} empty="No goods receipts or invoices yet." columns={[{ key: 't', label: 'Transaction', render: (r) => r.t }, { key: 'd', label: 'Document', render: (r) => <span className="mono">{r.doc}</span> }, { key: 'mv', label: 'MvT', render: (r) => r.mv }, { key: 'date', label: 'Posting date', render: (r) => r.date }, { key: 'q', label: 'Quantity', num: true, render: (r) => fmtQty(r.qty) }, { key: 'a', label: 'Amount', num: true, render: (r) => r.amount }]} />}
          {tab === 'status' && <div className="grid-3"><div className="stat-card"><span>Ordered</span><b>{fmtQty(po.items[0].qty)}</b></div><div className="stat-card"><span>Delivered (net)</span><b>{fmtQty(po.items[0].grQty - po.items[0].returnedQty)}</b></div><div className="stat-card"><span>Invoiced</span><b>{fmtQty(po.items[0].invoicedQty)}</b></div></div>}
        </>
      )}
    </TxFrame>
  );
}

export function ME2M({ tcode = 'ME2M' }: { tcode?: string }) {
  const g = useG((x) => x);
  const [mat, setMat] = useState('');
  const rows = [...g.pos].reverse().filter((p) => !mat || p.items.some((i) => i.material === mat));
  return (
    <TxFrame tcode={tcode} size="wide">
      {tcode === 'ME2M' && <div className="form-grid" style={{ marginBottom: 14 }}><Field label="Material" tech="MATNR">{(id) => <SelectF4 id={id} value={mat} onChange={setMat} placeholder="(all)" options={matOptions(g)} />}</Field></div>}
      <PoTable rows={rows} g={g} onSelect={(n) => useUi.getState().openTx('ME23N', { po: n })} />
    </TxFrame>
  );
}

export function ME80FN() {
  const g = useG((x) => x);
  const byVendor = g.vendors.map((v) => ({ vendor: v.name.split(' ')[0], value: Math.round(g.pos.filter((p) => p.vendor === v.id).reduce((s, p) => s + poValueInr(p), 0) / 1e5) / 1 })).filter((x) => x.value > 0);
  return (
    <TxFrame tcode="ME80FN" size="wide">
      <div className="surface" style={{ height: 280, padding: 12, marginBottom: 14 }}>
        {byVendor.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byVendor}>
              <CartesianGrid stroke="#1e2b3a" vertical={false} />
              <XAxis dataKey="vendor" tick={{ fill: '#9FB0C3', fontSize: 11 }} stroke="#263445" />
              <YAxis tick={{ fill: '#9FB0C3', fontSize: 11 }} stroke="#263445" unit=" L" />
              <Tooltip contentStyle={{ background: '#0F1722', border: '1px solid #263445', borderRadius: 8 }} formatter={(v) => [`₹${v} lakh`, 'PO value']} />
              <Bar dataKey="value" fill="#3B82F6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : <div className="empty">No purchase orders yet.</div>}
      </div>
      <PoTable rows={[...g.pos].reverse()} g={g} />
      <p style={{ marginTop: 10 }}><Simplified /> <span className="muted" style={{ fontSize: 12.5 }}>Values in INR at PO exchange rate incl. planned delivery costs.</span></p>
    </TxFrame>
  );
}

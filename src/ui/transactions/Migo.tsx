import { useEffect, useMemo, useState } from 'react';
import { Field, SelectF4, NumInput, Section, TextInput } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { Simplified, TAccountMini } from '../common/Chips';
import { useG } from '../hooks';
import { TxFrame, Kv, vendorName, fmtQty, useSubmit } from './shared';
import { formatGameDateTime } from '@/domain/engine/simClock';
import { formatInr } from '@/domain/engine/money';
import { plannedDeliveryCosts } from '@/domain/engine/pricing';
import { tolerances } from '@/config/tolerances';

type Action = 'gr' | 'sa' | 'subcon' | 'return' | 'gi';

const actions: { id: Action; label: string; mv: string }[] = [
  { id: 'gr', label: 'A01 Goods Receipt — Purchase Order', mv: '101' },
  { id: 'sa', label: 'A01 Goods Receipt — Scheduling Agreement', mv: '101' },
  { id: 'subcon', label: 'A01 Goods Receipt — Subcontracting PO', mv: '101 + 543' },
  { id: 'return', label: 'A02 Return Delivery — Purchase Order', mv: '122' },
  { id: 'gi', label: 'A07 Goods Issue — Production (automatic)', mv: '261' },
];

export function MIGO({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const grCandidates = g.pos.filter((p) => p.kind === 'NB' && p.items[0].itemCategory === '' && p.outputSent && !p.items[0].deliveryCompleted);
  const saLines = g.scheduleLines.filter((l) => l.grQty < l.qty);
  const subcon = g.pos.filter((p) => p.items[0].itemCategory === 'L' && p.components.some((c) => c.providedQty > 0) && p.items[0].grQty < p.items[0].qty);
  const returnable = g.pos.filter((p) => g.stock.some((s) => s.type === 'BLK' && s.material === p.items[0].material && s.qty > 0) && p.items[0].grQty - p.items[0].returnedQty > 0 && g.inspLots.some((l) => l.po === p.number && (l.decision?.rejectedQty ?? 0) > l.returnedQty));
  const initial: Action = params?.action as Action ?? (returnable.length ? 'return' : grCandidates.some((p) => g.shipments.some((s) => s.po === p.number && s.stage === 'gate')) ? 'gr' : saLines.some((l) => l.arrived) ? 'sa' : subcon.length ? 'subcon' : 'gr');
  const [action, setAction] = useState<Action>(initial);
  const refs = action === 'gr' ? grCandidates.map((p) => p.number) : action === 'subcon' ? subcon.map((p) => p.number) : action === 'return' ? returnable.map((p) => p.number) : action === 'sa' ? saLines.map((l) => `${l.po}/${l.line}`) : [];
  const [ref, setRef] = useState(params?.po ?? refs[0] ?? '');
  useEffect(() => {
    if (!refs.includes(ref)) setRef(refs[0] ?? '');
  }, [action]); // eslint-disable-line react-hooks/exhaustive-deps
  const [poNo, lineNo] = ref.split('/');
  const po = g.pos.find((p) => p.number === poNo);
  const item = po?.items[0];
  const mat = item ? g.materials.find((m) => m.id === item.material) : undefined;
  const shp = po ? [...g.shipments].reverse().find((s) => s.po === po.number) : undefined;
  const sl = action === 'sa' ? g.scheduleLines.find((l) => l.po === poNo && l.line === Number(lineNo)) : undefined;
  const lot = action === 'return' && po ? g.inspLots.find((l) => l.po === po.number && (l.decision?.rejectedQty ?? 0) > l.returnedQty) : undefined;
  const open = item ? (action === 'sa' && sl ? sl.qty - sl.grQty : action === 'return' && lot ? lot.decision!.rejectedQty - lot.returnedQty : item.qty - (item.grQty - item.returnedQty)) : 0;
  const [qty, setQty] = useState<number | ''>('');
  const [dn, setDn] = useState<number | ''>('');
  const [batch, setBatch] = useState('CELL2612A');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('0001 Poor quality');
  const [itemOk, setItemOk] = useState(false);
  useEffect(() => {
    setQty(open || '');
    setDn(open || '');
    setItemOk(false);
    if (lot) setBatch(lot.batch);
  }, [ref, action, open, lot]);
  const { error, setError, submit } = useSubmit();
  const tol = tolerances[g.difficulty];
  const preview = useMemo(() => {
    if (!po || !item || !qty) return null;
    const rate = po.currency === 'USD' ? po.exchangeRate : 1;
    const goods = Number(qty) * item.netPrice * rate;
    if (action === 'gr') {
      const dc = plannedDeliveryCosts(po, item, Number(qty));
      if (item.accountAssignment === 'K') return [{ dr: `Cost-centre expense 4100 ${formatInr(goods)}`, cr: `GR/IR clearing ${formatInr(goods)}` }];
      return [{ dr: `Inventory ${formatInr(goods + dc.freight + dc.customs)}`, cr: `GR/IR ${formatInr(goods)}${dc.freight ? ` · Freight clr ${formatInr(dc.freight)} · Customs clr ${formatInr(dc.customs)}` : ''}` }];
    }
    if (action === 'sa') return [{ dr: `Inventory ${formatInr(goods)}`, cr: `GR/IR ${formatInr(goods)}` }];
    if (action === 'return') return [{ dr: `GR/IR ${formatInr(goods)}`, cr: `Inventory ${formatInr(goods)}` }];
    if (action === 'subcon') return [{ dr: 'Pack inventory (components at MAP + fee)', cr: `Component inventory (543) · GR/IR fee ${formatInr(goods)}` }];
    return null;
  }, [po, item, qty, action]);
  const post = () => {
    if (!itemOk) {
      setError('Tick "Item OK" to confirm the line before posting (as in SAP MIGO).');
      return;
    }
    if (action === 'gr' && po) submit({ type: 'POST_GR', po: po.number, item: item!.item, qty: Number(qty), deliveryNoteQty: Number(dn), batch, deliveryNote: note });
    if (action === 'sa' && sl) submit({ type: 'POST_GR_SA', sa: sl.po, line: sl.line, qty: Number(qty) });
    if (action === 'subcon' && po) submit({ type: 'POST_GR_SUBCON', po: po.number, item: item!.item, qty: Number(qty) });
    if (action === 'return' && po) submit({ type: 'RETURN_DELIVERY', po: po.number, item: item!.item, qty: Number(qty), batch, reason });
  };
  const mv = actions.find((a) => a.id === action)!.mv;
  const recentGi = g.matDocs.filter((m) => m.items.some((i) => i.movementType === '261')).slice(-15).reverse();
  return (
    <TxFrame tcode="MIGO" size="wide" error={error} footer={action !== 'gi' ? <><span className="hint">Movement type <b className="mono">{mv}</b> · posting date {formatGameDateTime(g.now)}</span><div style={{ flex: 1 }} /><label className="check"><input type="checkbox" checked={itemOk} onChange={(e) => setItemOk(e.target.checked)} /> Item OK</label><button className="btn primary" onClick={post} disabled={!ref}>Post</button></> : undefined}>
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Action / reference" tech="ACTION / REFDOC">{(id) => <SelectF4 id={id} value={action} onChange={(v) => setAction(v as Action)} options={actions.map((a) => ({ value: a.id, label: a.label }))} />}</Field>
        {action !== 'gi' && <Field label={action === 'sa' ? 'Scheduling agreement / line' : 'Purchase order'} tech="EBELN">{(id) => <SelectF4 id={id} value={ref} onChange={setRef} placeholder={refs.length ? '(select)' : '(nothing open)'} options={refs.map((r) => { const p = g.pos.find((x) => x.number === r.split('/')[0]); const s = g.shipments.find((x) => x.po === p?.number && x.stage === 'gate'); return { value: r, label: `${p ? vendorName(g, p.vendor) : ''} · ${p?.items[0].material ?? ''}`, hint: action === 'sa' ? (g.scheduleLines.find((l) => `${l.po}/${l.line}` === r)?.arrived ? 'truck arrived' : 'not arrived') : action === 'gr' ? (s ? 'at gate' : 'in transit') : undefined }; })} />}</Field>}
        {action !== 'gi' && <Field label="Movement type" tech="BWART">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>{mv}</div>}</Field>}
      </div>
      {action === 'gi' && (
        <>
          <div className="callout">The battery-pack line and scooter assembly back-flush components every game hour with movement <b className="mono">261</b>: Dr Consumption / Cr Inventory <Simplified />. You can watch them here or in MB51.</div>
          <DataTable rows={recentGi} rowKey={(d) => d.number} columns={[{ key: 'n', label: 'Mat. doc.', render: (d) => <span className="mono">{d.number}</span> }, { key: 'd', label: 'Date', render: (d) => d.postingDate }, { key: 'i', label: 'Items', render: (d) => d.items.map((i) => `${fmtQty(i.qty)} ${i.material}`).join(' · ') }]} />
        </>
      )}
      {action !== 'gi' && po && item && mat && (
        <>
          {action === 'gr' && shp && shp.stage !== 'gate' && shp.stage !== 'received' && <div className="callout warn">⏳ Shipment {shp.id} is at stage <b>{shp.stage}</b> — ETA {formatGameDateTime(shp.arriveAt)}. Use <b>Next event</b> to fast-forward.</div>}
          {action === 'sa' && sl && !sl.arrived && <div className="callout warn">⏳ Truck for line {sl.line} due {formatGameDateTime(sl.truckDueAt + sl.truckLateBy)}.</div>}
          <div className="obj-header">
            <Kv label="Vendor">{vendorName(g, po.vendor)}</Kv>
            <Kv label="Material">{mat.id} · {mat.description}</Kv>
            <Kv label="Open quantity">{fmtQty(open)} {mat.baseUnit}</Kv>
            <Kv label="Destination">{action === 'sa' ? 'LN01 line-side' : item.accountAssignment === 'K' ? 'Cost centre 4100 (no stock)' : action === 'return' ? 'Back to vendor' : mat.qiOnGr ? 'RM01 · Quality inspection' : 'RM01 · Unrestricted'}</Kv>
            {action === 'gr' && <Kv label="Tolerance">over {Math.round(tol.overDeliveryPct * 100)}% / under {Math.round(tol.underDeliveryPct * 100)}%</Kv>}
          </div>
          <Section title="Item detail">
            <div className="form-grid">
              <Field label="Quantity in unit of entry" tech="ERFMG" required help="The quantity you physically counted.">{(id) => <NumInput id={id} value={qty} onChange={setQty} />}</Field>
              {action === 'gr' && <Field label="Qty in delivery note" tech="LSMNG" help="What the vendor's delivery note says — differences are recorded.">{(id) => <NumInput id={id} value={dn} onChange={setDn} />}</Field>}
              {(mat.batchManaged || action === 'return') && <Field label="Batch" tech="CHARG" required help="Cells are batch-managed. Use e.g. CELL2612A (Dec 2026, lot A).">{(id) => <TextInput id={id} value={batch} onChange={setBatch} mono upper />}</Field>}
              {action === 'gr' && <Field label="Delivery note" tech="LFSNR">{(id) => <TextInput id={id} value={note} onChange={setNote} placeholder="e.g. DN-88213" />}</Field>}
              {action === 'return' && <Field label="Reason for movement" tech="GRUND" required>{(id) => <SelectF4 id={id} value={reason} onChange={setReason} options={[{ value: '0001 Poor quality', label: '' }, { value: '0002 Damaged in transit', label: '' }, { value: '0003 Wrong material', label: '' }]} />}</Field>}
              {action === 'subcon' && <div className="callout" style={{ gridColumn: '1 / -1' }}>Components consumed automatically (543): {po.components.map((c) => `${fmtQty(Math.round((c.qty / item.qty) * (Number(qty) || 0)))} × ${c.material}`).join(' + ')} from special stock O at {vendorName(g, po.vendor)}.</div>}
            </div>
          </Section>
          {preview && (
            <Section title="Accounting preview" extra={<Simplified />}>
              <TAccountMini entries={preview} />
            </Section>
          )}
        </>
      )}
      {action !== 'gi' && !po && <div className="empty surface">Nothing open for this action. {action === 'gr' ? 'Transmit a PO (ME9F) and wait for the truck.' : action === 'sa' ? 'Create schedule lines in ME38.' : action === 'subcon' ? 'Provide components in ME2O first.' : 'Nothing is in blocked stock to return.'}</div>}
    </TxFrame>
  );
}

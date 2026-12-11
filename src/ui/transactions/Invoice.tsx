import { useEffect, useMemo, useState } from 'react';
import { Field, SelectF4, NumInput, DateInput, Section, TextInput, Tabs } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { Simplified, StatusChip, TAccountMini } from '../common/Chips';
import { useG } from '../hooks';
import { TxFrame, Kv, vendorName, fmtQty, useSubmit, todayOf } from './shared';
import { threeWayMatch } from '@/domain/engine/threeWayMatch';
import { plannedDeliveryCosts } from '@/domain/engine/pricing';
import { grirBalance } from '@/domain/engine/scoring';
import { formatAmount, formatInr, round2 } from '@/domain/engine/money';
import { tolerances } from '@/config/tolerances';
import { prices } from '@/config/prices';

export function MIRO({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const today = todayOf(g);
  const [layout, setLayout] = useState<'goods' | 'dc'>(params?.layout === 'dc' ? 'dc' : 'goods');
  const goodsPos = g.pos.filter((p) => !p.ers && p.items.some((i) => (i.itemCategory === 'D' ? (i.sesValue > 0 ? 1 : 0) : i.grQty - i.returnedQty) - i.invoicedQty > 0));
  const dcPos = g.pos.filter((p) => p.conditions.some((c) => c.type === 'FRB1') && p.items[0].grQty > 0 && !g.invoices.some((i) => i.items.some((x) => x.po === p.number && x.deliveryCost)));
  const list = layout === 'goods' ? goodsPos : dcPos;
  const [poNo, setPoNo] = useState(params?.po && list.some((p) => p.number === params.po) ? params.po : list[0]?.number ?? '');
  useEffect(() => {
    if (!list.some((p) => p.number === poNo)) setPoNo(list[0]?.number ?? '');
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const po = g.pos.find((p) => p.number === poNo);
  const item = po?.items[0];
  const v = po ? g.vendors.find((x) => x.id === po.vendor) : undefined;
  const msg = g.inbox.find((m) => m.at <= g.now && m.ref === poNo && (layout === 'goods' ? m.kind === 'invoice' : m.kind === 'dc-invoice') && !g.invoices.some((i) => i.reference === m.data?.reference));
  const openQty = item ? (item.itemCategory === 'D' ? (item.sesValue > 0 ? 1 : 0) : item.grQty - item.returnedQty) - item.invoicedQty : 0;
  const [date, setDate] = useState(today);
  const [refNo, setRefNo] = useState('');
  const [qty, setQty] = useState<number | ''>('');
  const [amount, setAmount] = useState<number | ''>('');
  const [tax, setTax] = useState<number | ''>(0);
  const [gross, setGross] = useState<number | ''>('');
  const [freight, setFreight] = useState<number | ''>('');
  const [customs, setCustoms] = useState<number | ''>('');
  const { error, submit } = useSubmit();
  useEffect(() => {
    if (!po || !item) return;
    setRefNo('');
    if (layout === 'goods') {
      setQty(openQty);
      const net = round2(openQty * item.netPrice);
      setAmount(net);
      const t = v?.country === 'IN' ? round2(net * prices.gstPct) : 0;
      setTax(t);
      setGross('');
    } else {
      const pl = plannedDeliveryCosts(po, item, item.grQty);
      setFreight(pl.freight);
      setCustoms(pl.customs);
      setGross('');
    }
  }, [poNo, layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const loadInbox = () => {
    if (!msg?.data) return;
    const d = msg.data;
    setRefNo(String(d.reference));
    setDate(String(d.invoiceDate) <= today ? String(d.invoiceDate) : today);
    if (layout === 'goods') {
      setQty(Number(d.qty));
      setAmount(Number(d.net));
      setTax(Number(d.tax));
      setGross(Number(d.gross));
    } else {
      setFreight(Number(d.freight));
      setCustoms(Number(d.customs));
      setGross(Number(d.gross));
    }
  };
  const cur = po?.currency ?? 'INR';
  const lineTotal = layout === 'goods' ? (Number(amount) || 0) + (Number(tax) || 0) : (Number(freight) || 0) + (Number(customs) || 0);
  const balance = round2((Number(gross) || 0) - lineTotal);
  const tol = tolerances[g.difficulty];
  const match = useMemo(() => (po && layout === 'goods' && qty ? threeWayMatch(po, [{ poItem: item!.item, qty: Number(qty), amount: Number(amount) || 0 }], tol, po.exchangeRate) : null), [po, item, qty, amount, tol, layout]);
  const rateNow = cur === 'USD' ? g.usdInr : 1;
  const fi = useMemo(() => {
    if (!po || !item || layout !== 'goods' || !qty) return null;
    const poRate = po.currency === 'USD' ? po.exchangeRate : 1;
    const grVal = Number(qty) * item.netPrice * poRate;
    const pd = (Number(amount) - Number(qty) * item.netPrice) * poRate;
    const ex = Number(amount) * (rateNow - poRate);
    const vend = grVal + pd + ex + Number(tax) * rateNow;
    return [{ dr: `GR/IR ${formatInr(grVal)}${pd ? ` · Price diff → ${item.accountAssignment === 'K' || item.itemCategory === 'D' ? 'expense' : 'inventory'} ${formatInr(pd)}` : ''}${ex ? ` · FX diff ${formatInr(ex)}` : ''}${Number(tax) ? ` · Input tax ${formatInr(Number(tax) * rateNow)}` : ''}`, cr: `Vendor ${po.vendor} ${formatInr(vend)}` }];
  }, [po, item, qty, amount, tax, rateNow, layout]);
  const post = () => {
    if (!po || !item) return;
    if (layout === 'goods') submit({ type: 'POST_INVOICE', input: { po: po.number, invoiceDate: date, reference: refNo, items: [{ poItem: item.item, qty: Number(qty), amount: Number(amount) }], taxAmount: Number(tax) || 0, grossAmount: Number(gross) || 0 } });
    else submit({ type: 'POST_DC_INVOICE', input: { po: po.number, vendor: 'V-100007', invoiceDate: date, reference: refNo, freight: Number(freight), customs: Number(customs), grossAmount: Number(gross) || 0 } });
  };
  return (
    <TxFrame tcode="MIRO" size="wide" error={error} footer={<><span className="hint" style={{ color: balance === 0 && gross !== '' ? '#5ee0a6' : '#ffbf66' }}>{gross === '' ? 'Enter the gross amount from the invoice' : balance === 0 ? '● Balance 0.00 — ready to post' : `● Balance ${balance.toFixed(2)} ${cur} — must be zero`}</span><div style={{ flex: 1 }} /><button className="btn primary" onClick={post} disabled={!po}>Post invoice</button></>}>
      <Tabs value={layout} onChange={setLayout} tabs={[{ id: 'goods', label: 'Goods / service items' }, { id: 'dc', label: 'Planned delivery costs' }]} />
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <Field label="Purchase order" tech="EBELN" required help="Items are proposed from PO + goods receipts (GR-based IV).">{(id) => <SelectF4 id={id} value={poNo} onChange={setPoNo} placeholder={list.length ? '(select)' : '(nothing to invoice)'} options={list.map((p) => ({ value: p.number, label: `${vendorName(g, layout === 'dc' ? 'V-100007' : p.vendor)} · ${p.items[0].material}` }))} />}</Field>
        <Field label="Invoice date" tech="BLDAT" required>{(id) => <DateInput id={id} value={date} onChange={setDate} />}</Field>
        <Field label="Reference" tech="XBLNR" required help="The vendor's invoice number — the system checks for duplicates.">{(id) => <TextInput id={id} value={refNo} onChange={setRefNo} mono placeholder="e.g. 001/INV/2612/457" />}</Field>
        <Field label={`Gross amount (${layout === 'dc' ? 'INR' : cur})`} tech="RMWWR" required help="Total on the invoice including tax.">{(id) => <NumInput id={id} value={gross} onChange={setGross} step={0.01} />}</Field>
      </div>
      {msg && (
        <div className="callout">
          <div style={{ flex: 1 }}>
            <b>📨 {msg.subject}</b>
            <div className="muted" style={{ marginTop: 4 }}>{msg.body}</div>
          </div>
          <button className="btn sm secondary" onClick={loadInbox}>Use invoice data</button>
        </div>
      )}
      {!msg && po && <div className="callout warn">⏳ No invoice from the vendor in your inbox yet for this PO. You can still key the data, or wait (Next event).</div>}
      {po && item && layout === 'goods' && (
        <>
          <div className="obj-header">
            <Kv label="Vendor">{vendorName(g, po.vendor)}</Kv>
            <Kv label="PO price">{formatAmount(item.netPrice, cur, 4)}</Kv>
            <Kv label="GR not yet invoiced">{fmtQty(openQty)} {item.unit}</Kv>
            <Kv label="Rate today">{cur === 'USD' ? `₹${g.usdInr.toFixed(2)} (PO ₹${po.exchangeRate.toFixed(2)})` : '—'}</Kv>
            <Kv label="Tolerance PP">±{(tol.priceVariancePct * 100).toFixed(1)}%</Kv>
          </div>
          <Section title="Item">
            <div className="form-grid">
              <Field label="Quantity" tech="MENGE">{(id) => <NumInput id={id} value={qty} onChange={setQty} />}</Field>
              <Field label={`Amount (${cur})`} tech="WRBTR" help="Net amount for the item as billed.">{(id) => <NumInput id={id} value={amount} onChange={setAmount} step={0.01} />}</Field>
              <Field label={`Tax (${cur})`} tech="WMWST" help="GST 18% for domestic vendors. Import IGST is paid at customs and ignored here (simplified).">{(id) => <NumInput id={id} value={tax} onChange={setTax} step={0.01} />}</Field>
            </div>
          </Section>
          {match && match.lines[0] && (
            <Section title="3-way match — PO vs GR vs invoice">
              <div className="match-row head"><span>Check</span><span>Purchase order</span><span>Goods receipt</span><span>Invoice</span><span>Result</span></div>
              <div className="match-row">
                <span>Quantity</span>
                <span className="num">{fmtQty(match.lines[0].poQty)}</span>
                <span className="num">{fmtQty(match.lines[0].grQty)}</span>
                <span className="num">{fmtQty(match.lines[0].invQty)}</span>
                <span className={match.lines[0].qtyOk ? 'mark-ok' : 'mark-bad'}>{match.lines[0].qtyOk ? '✔ OK' : '✖ DQ'}</span>
              </div>
              <div className="match-row">
                <span>Unit price</span>
                <span className="num">{formatAmount(match.lines[0].poPrice, cur, 4)}</span>
                <span className="num muted">at PO price</span>
                <span className="num">{formatAmount(match.lines[0].invPrice, cur, 4)}</span>
                <span className={match.lines[0].priceOk ? 'mark-ok' : 'mark-bad'}>{match.lines[0].priceOk ? '✔ OK' : '✖ PP'}</span>
              </div>
              {match.blockReasons.length > 0 ? <div className="callout warn">⚠ Will post with <b>payment block R</b>: {match.blockReasons.join(' · ')}. Review and release it in MRBR.</div> : <div className="callout ok">✔ Within tolerance — the invoice will be free for payment.</div>}
            </Section>
          )}
          {fi && <Section title="Accounting preview" extra={<Simplified />}><TAccountMini entries={fi} /></Section>}
        </>
      )}
      {po && item && layout === 'dc' && (
        <>
          <div className="callout">Planned delivery costs were credited to <b>freight</b> and <b>customs clearing</b> at goods receipt. The forwarder's invoice debits those clearing accounts and creates the payable to BlueWave. <Simplified /></div>
          <div className="form-grid">
            <Field label="Invoicing party" tech="LIFRE">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>V-100007 · BlueWave Logistics</div>}</Field>
            <Field label="FRB1 freight (₹)" tech="WRBTR">{(id) => <NumInput id={id} value={freight} onChange={setFreight} step={0.01} />}</Field>
            <Field label="ZCUS customs (₹)" tech="WRBTR">{(id) => <NumInput id={id} value={customs} onChange={setCustoms} step={0.01} />}</Field>
          </div>
          <Section title="Accounting preview" extra={<Simplified />}>
            <TAccountMini entries={[{ dr: `Freight clearing ${formatInr(Number(freight) || 0)} · Customs clearing ${formatInr(Number(customs) || 0)}`, cr: `Vendor V-100007 ${formatInr(lineTotal)}` }]} />
          </Section>
        </>
      )}
    </TxFrame>
  );
}

export function MRBR() {
  const g = useG((x) => x);
  const blocked = g.invoices.filter((i) => i.paymentBlock === 'R');
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="MRBR" size="wide" error={error}>
      <div className="callout">Review why each invoice was blocked. If the price increase is justified (e.g. the supplier's announced surcharge), release it manually. Otherwise keep it blocked and ask for a credit memo (MIRO → subsequent credit).</div>
      <DataTable
        rows={blocked}
        rowKey={(i) => i.number}
        empty="✔ No blocked invoices."
        columns={[
          { key: 'n', label: 'Invoice', tech: 'BELNR', render: (i) => <span className="mono">{i.number}</span> },
          { key: 'v', label: 'Vendor', render: (i) => vendorName(g, i.vendor) },
          { key: 'r', label: 'Reference', tech: 'XBLNR', render: (i) => i.reference },
          { key: 'a', label: 'Gross', num: true, render: (i) => formatAmount(i.grossAmount, i.currency) },
          { key: 'b', label: 'Blocking reason', render: (i) => <span style={{ whiteSpace: 'normal' }}>{i.blockReasons.join(' · ')}</span> },
          { key: 'x', label: '', render: (i) => <button className="btn sm primary" onClick={() => submit({ type: 'RELEASE_INVOICE', number: i.number }, { close: false })}>Release</button> },
        ]}
      />
      <Section title="Recently released / free invoices">
        <DataTable rows={g.invoices.filter((i) => i.paymentBlock === '' && i.blockReasons.length)} rowKey={(i) => i.number} empty="None." columns={[{ key: 'n', label: 'Invoice', render: (i) => <span className="mono">{i.number}</span> }, { key: 'v', label: 'Vendor', render: (i) => vendorName(g, i.vendor) }, { key: 's', label: 'Status', render: () => <StatusChip tone="ok">Released</StatusChip> }]} />
      </Section>
    </TxFrame>
  );
}

export function MR11() {
  const g = useG((x) => x);
  const rows = g.pos.map((p) => ({ po: p, bal: grirBalance(g, p.number) })).filter((r) => Math.abs(r.bal) >= 0.01);
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="MR11" size="wide" error={error}>
      <div className="callout">GR/IR shows a <b>credit</b> balance when goods were received but not (yet) invoiced, and a <b>debit</b> balance when invoiced quantity exceeds received. At period end, clear residual differences that will never be invoiced. <Simplified /></div>
      <DataTable
        rows={rows}
        rowKey={(r) => r.po.number}
        empty="✔ Every PO's GR/IR balance is zero."
        columns={[
          { key: 'p', label: 'Purchase order', render: (r) => <span className="mono">{r.po.number}</span> },
          { key: 'v', label: 'Vendor', render: (r) => vendorName(g, r.po.vendor) },
          { key: 'gr', label: 'GR qty', num: true, render: (r) => fmtQty(r.po.items[0].grQty - r.po.items[0].returnedQty) },
          { key: 'ir', label: 'IR qty', num: true, render: (r) => fmtQty(r.po.items[0].invoicedQty) },
          { key: 'b', label: 'GR/IR balance', num: true, render: (r) => <b style={{ color: r.bal < 0 ? '#ffbf66' : '#8ab6ff' }}>{formatInr(r.bal, { decimals: 2 })} {r.bal < 0 ? 'Cr' : 'Dr'}</b> },
          { key: 'x', label: '', render: (r) => <button className="btn sm secondary" onClick={() => submit({ type: 'CLEAR_GRIR', po: r.po.number }, { close: false })} title="Only clear differences that will never be invoiced!">Clear</button> },
        ]}
      />
    </TxFrame>
  );
}

export function MRRL() {
  const g = useG((x) => x);
  const rows = g.pos.filter((p) => p.ers).flatMap((p) => p.items.map((i) => ({ po: p, open: i.grQty - i.returnedQty - i.invoicedQty, price: i.netPrice }))).filter((r) => r.open > 0);
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="MRRL" size="wide" error={error} footer={<><span className="hint">Settles at PO price + GST 18%. The vendor sends no invoice.</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!rows.length} onClick={() => submit({ type: 'ERS_SETTLE' }, { close: false })}>Execute settlement</button></>}>
      <DataTable
        rows={rows}
        rowKey={(r) => r.po.number}
        empty="No goods receipts waiting for ERS."
        columns={[
          { key: 'p', label: 'Purch. doc.', render: (r) => <span className="mono">{r.po.number}</span> },
          { key: 'v', label: 'Vendor', render: (r) => vendorName(g, r.po.vendor) },
          { key: 'q', label: 'GR qty to settle', num: true, render: (r) => fmtQty(r.open) },
          { key: 'n', label: 'Net', num: true, render: (r) => formatInr(r.open * r.price) },
          { key: 't', label: 'Tax', num: true, render: (r) => formatInr(r.open * r.price * prices.gstPct) },
        ]}
      />
      <Section title="ERS invoices created">
        <DataTable rows={g.invoices.filter((i) => i.origin === 'MRRL')} rowKey={(i) => i.number} empty="None yet." columns={[{ key: 'n', label: 'Invoice', render: (i) => <span className="mono">{i.number}</span> }, { key: 'r', label: 'Reference', render: (i) => i.reference }, { key: 'g', label: 'Gross', num: true, render: (i) => formatInr(i.grossAmount) }]} />
      </Section>
    </TxFrame>
  );
}

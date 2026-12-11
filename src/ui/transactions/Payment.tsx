import { useMemo, useState } from 'react';
import { Field, SelectF4, DateInput, TextInput, Section } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { Simplified, StatusChip, TAccountMini } from '../common/Chips';
import { useG } from '../hooks';
import { TxFrame, vendorName, vendorOptions, useSubmit, todayOf, Kv } from './shared';
import { proposePayments } from '@/domain/engine/postingRules';
import { formatInr } from '@/domain/engine/money';
import { addDays, dayIndexOf } from '@/domain/engine/simClock';
import type { VendorOpenItem } from '@/domain/documents/types';

function itemTone(o: VendorOpenItem, today: string): ['ok' | 'warn' | 'bad' | 'neutral', string] {
  if (o.cleared) return ['ok', 'Cleared'];
  if (o.blocked) return ['warn', 'Blocked R'];
  if (dayIndexOf(o.dueDate) < dayIndexOf(today)) return ['bad', 'Overdue'];
  if (o.discountPct && dayIndexOf(today) <= dayIndexOf(o.discountDate)) return ['ok', `Discount until ${o.discountDate}`];
  return ['neutral', 'Open'];
}

export function FBL1N() {
  const g = useG((x) => x);
  const today = todayOf(g);
  const [vendor, setVendor] = useState('');
  const [status, setStatus] = useState<'open' | 'cleared' | 'all'>('open');
  const rows = g.openItems.filter((o) => (!vendor || o.vendor === vendor) && (status === 'all' || (status === 'open' ? !o.cleared : o.cleared)));
  const total = rows.reduce((s, o) => s + o.amountInr, 0);
  return (
    <TxFrame tcode="FBL1N" size="wide">
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Vendor" tech="LIFNR">{(id) => <SelectF4 id={id} value={vendor} onChange={setVendor} placeholder="(all)" options={vendorOptions(g)} />}</Field>
        <Field label="Line item selection">{(id) => <SelectF4 id={id} value={status} onChange={(v) => setStatus(v as typeof status)} options={[{ value: 'open', label: 'Open items' }, { value: 'cleared', label: 'Cleared items' }, { value: 'all', label: 'All items' }]} />}</Field>
      </div>
      <DataTable
        rows={rows}
        rowKey={(o) => o.id}
        empty="No line items for this selection."
        columns={[
          { key: 's', label: 'Status', render: (o) => { const [t, l] = itemTone(o, today); return <StatusChip tone={t}>{l}</StatusChip>; } },
          { key: 'v', label: 'Vendor', tech: 'LIFNR', render: (o) => vendorName(g, o.vendor) },
          { key: 'd', label: 'Doc. no.', tech: 'BELNR', render: (o) => <span className="mono">{o.fiDoc}</span> },
          { key: 'r', label: 'Reference', tech: 'XBLNR', render: (o) => o.reference },
          { key: 'b', label: 'Baseline', tech: 'ZFBDT', render: (o) => o.baselineDate },
          { key: 'dd', label: 'Net due', tech: 'NETDT', render: (o) => o.dueDate },
          { key: 'cd', label: 'Discount date', render: (o) => (o.discountPct ? `${o.discountDate} (${o.discountPct * 100}%)` : '—') },
          { key: 'a', label: 'Amount', tech: 'DMBTR', num: true, render: (o) => formatInr(o.amountInr, { decimals: 2 }) },
          { key: 'c', label: 'Clearing doc.', tech: 'AUGBL', render: (o) => o.clearingDoc ?? '' },
        ]}
        foot={<tr><td colSpan={7}>Total</td><td className="num">{formatInr(total, { decimals: 2 })}</td><td /></tr>}
      />
    </TxFrame>
  );
}

export function F110() {
  const g = useG((x) => x);
  const today = todayOf(g);
  const [stage, setStage] = useState(0);
  const [runId, setRunId] = useState(`VR${String(g.payments.filter((p) => !p.manual).length + 1).padStart(2, '0')}`);
  const [next, setNext] = useState(addDays(today, 30));
  const [vendor, setVendor] = useState('');
  const [done, setDone] = useState<string[] | null>(null);
  const params = { runDate: today, runId, nextRunDate: next, vendors: vendor ? [vendor] : undefined, method: 'T' as const };
  const proposal = useMemo(() => proposePayments(g, params), [g, today, runId, next, vendor]); // eslint-disable-line react-hooks/exhaustive-deps
  const { error, submit } = useSubmit();
  const run = () => {
    const before = g.payments.length;
    if (submit({ type: 'PAYMENT_RUN', params }, { close: false })) {
      setDone([String(before)]);
      setStage(3);
    }
  };
  const paidNow = done ? g.payments.slice(Number(done[0])) : [];
  const steps = ['Parameters', 'Proposal', 'Payment run', 'Payment medium'];
  return (
    <TxFrame tcode="F110" size="wide" error={error} footer={<><span className="hint">Company code 1000 · payment method T (bank transfer) · house bank SBK01</span><div style={{ flex: 1 }} />{stage > 0 && stage < 3 && <button className="btn" onClick={() => setStage(stage - 1)}>Back</button>}{stage === 0 && <button className="btn primary" onClick={() => setStage(1)}>Edit proposal →</button>}{stage === 1 && <button className="btn primary" disabled={!proposal.vendors.length} onClick={() => setStage(2)}>Schedule payment run →</button>}{stage === 2 && <button className="btn primary" onClick={run}>Execute payment run</button>}</>}>
      <div className="steps" role="list">
        {steps.map((s, i) => (
          <div key={s} role="listitem" className={`st ${i === stage ? 'on' : i < stage ? 'done' : ''}`}>
            <i>{i < stage ? '✓' : i + 1}</i>
            {s}
          </div>
        ))}
      </div>
      {stage === 0 && (
        <div className="form-grid">
          <Field label="Run date" tech="LAUFD">{(id) => <TextInput id={id} value={today} mono />}</Field>
          <Field label="Identification" tech="LAUFI" required help="Up to 5 characters, e.g. VR01.">{(id) => <TextInput id={id} value={runId} onChange={setRunId} mono upper />}</Field>
          <Field label="Company code" tech="ZBUKR">{(id) => <TextInput id={id} value="1000" mono />}</Field>
          <Field label="Payment method" tech="ZWELS">{(id) => <TextInput id={id} value="T — bank transfer" mono />}</Field>
          <Field label="Next payment date" tech="NEDAT" required help="Every item that would be due before the next run is paid in this run. Items with a cash discount still open are paid early.">{(id) => <DateInput id={id} value={next} onChange={setNext} />}</Field>
          <Field label="Vendor (optional)" tech="LIFNR">{(id) => <SelectF4 id={id} value={vendor} onChange={setVendor} placeholder="(all vendors)" options={vendorOptions(g)} />}</Field>
        </div>
      )}
      {stage === 1 && (
        <>
          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div className="stat-card"><span>Payees</span><b>{proposal.vendors.length}</b></div>
            <div className="stat-card"><span>Total to pay</span><b>{formatInr(proposal.total, { compact: true })}</b></div>
            <div className="stat-card"><span>Cash discount</span><b style={{ color: '#5ee0a6' }}>{formatInr(proposal.vendors.reduce((s, v) => s + v.discount, 0))}</b></div>
          </div>
          <DataTable
            rows={proposal.vendors.flatMap((v) => v.items.map((i) => ({ v: v.vendor, i })))}
            rowKey={(r) => r.i.item.id}
            empty="Proposal is empty — no items due by the next payment date (check FBL1N and payment blocks)."
            columns={[
              { key: 'v', label: 'Payee', render: (r) => vendorName(g, r.v) },
              { key: 'r', label: 'Reference', render: (r) => r.i.item.reference },
              { key: 'why', label: 'Why included', render: (r) => r.i.reason },
              { key: 'a', label: 'Amount', num: true, render: (r) => formatInr(r.i.item.amountInr, { decimals: 2 }) },
              { key: 'd', label: 'Discount', num: true, render: (r) => formatInr(r.i.discountInr, { decimals: 2 }) },
              { key: 'p', label: 'Payment', num: true, render: (r) => <b>{formatInr(r.i.payInr, { decimals: 2 })}</b> },
            ]}
          />
          {proposal.exceptions.length > 0 && (
            <Section title={`Exception list (${proposal.exceptions.length})`}>
              <DataTable rows={proposal.exceptions} rowKey={(e) => e.item.id} columns={[{ key: 'v', label: 'Vendor', render: (e) => vendorName(g, e.item.vendor) }, { key: 'r', label: 'Reference', render: (e) => e.item.reference }, { key: 'a', label: 'Amount', num: true, render: (e) => formatInr(e.item.amountInr) }, { key: 'x', label: 'Reason', render: (e) => e.reason }]} />
            </Section>
          )}
        </>
      )}
      {stage === 2 && (
        <>
          <div className="callout">The payment run will post one payment document per vendor, clear the listed open items and transfer <b>{formatInr(proposal.total)}</b> from the bank (cash now {formatInr(g.cashInr, { compact: true })}).</div>
          <Section title="Postings" extra={<Simplified />}>
            <TAccountMini entries={[{ dr: `Vendors ${formatInr(proposal.total + proposal.vendors.reduce((s, v) => s + v.discount, 0))}`, cr: `Bank ${formatInr(proposal.total)}${proposal.vendors.some((v) => v.discount) ? ` · Cash discount received ${formatInr(proposal.vendors.reduce((s, v) => s + v.discount, 0))}` : ''}` }]} />
          </Section>
        </>
      )}
      {stage === 3 && (
        <>
          <div className="callout ok">✔ Payment run {runId} executed — {paidNow.length} payment document(s).</div>
          <Section title="Payment medium (bank transfer file — preview)">
            <pre className="surface mono" style={{ padding: 14, fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: 0 }}>
              {`:20:${runId}-${today.replace(/-/g, '')}\n:25:SBK01/11010000 VoltRide Mobility Pvt. Ltd.\n` +
                paidNow.map((p) => { const v = g.vendors.find((x) => x.id === p.vendor)!; return `:61:${today} D ${p.paidInr.toFixed(2)} INR  ${p.number}\n:86:${v.name} · ${v.bank}${p.discountInr ? ` · discount ${p.discountInr.toFixed(2)}` : ''}`; }).join('\n')}
            </pre>
          </Section>
          <div className="obj-header" style={{ marginTop: 12 }}>
            <Kv label="Total paid">{formatInr(paidNow.reduce((s, p) => s + p.paidInr, 0))}</Kv>
            <Kv label="Discount captured">{formatInr(paidNow.reduce((s, p) => s + p.discountInr, 0))}</Kv>
            <Kv label="Cash after run">{formatInr(g.cashInr, { compact: true })}</Kv>
          </div>
        </>
      )}
    </TxFrame>
  );
}

export function F53() {
  const g = useG((x) => x);
  const vendorsWithOpen = [...new Set(g.openItems.filter((o) => !o.cleared).map((o) => o.vendor))];
  const [vendor, setVendor] = useState(vendorsWithOpen[0] ?? '');
  const items = g.openItems.filter((o) => o.vendor === vendor && !o.cleared);
  const [sel, setSel] = useState<string[]>([]);
  const { error, submit } = useSubmit();
  const total = items.filter((i) => sel.includes(i.id)).reduce((s, i) => s + i.amountInr, 0);
  return (
    <TxFrame tcode="F-53" size="wide" error={error} footer={<><span className="hint">Bank account 11010000 · amount {formatInr(total, { decimals: 2 })}</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!sel.length} onClick={() => submit({ type: 'MANUAL_PAYMENT', vendor, openItemIds: sel })}>Post payment</button></>}>
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Vendor" tech="LIFNR">{(id) => <SelectF4 id={id} value={vendor} onChange={(v) => { setVendor(v); setSel([]); }} placeholder="(select)" options={vendorOptions(g, (x) => vendorsWithOpen.includes(x))} />}</Field>
      </div>
      <DataTable
        rows={items}
        rowKey={(o) => o.id}
        empty="No open items."
        columns={[
          { key: 'c', label: '', render: (o) => <input type="checkbox" aria-label={`Select ${o.reference}`} disabled={o.blocked} checked={sel.includes(o.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id)))} /> },
          { key: 'r', label: 'Reference', render: (o) => o.reference },
          { key: 'd', label: 'Net due', render: (o) => o.dueDate },
          { key: 'b', label: 'Block', render: (o) => (o.blocked ? 'R' : '') },
          { key: 'a', label: 'Amount', num: true, render: (o) => formatInr(o.amountInr, { decimals: 2 }) },
        ]}
      />
    </TxFrame>
  );
}

import { useMemo, useState } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Field, SelectF4 } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { useG } from '../hooks';
import { TxFrame, Kv, matOptions, fmtQty, useSubmit } from './shared';
import { stockRequirementsList, mrpProposals, dailyRequirement, stockByType } from '@/domain/engine/mrp';
import { formatInr } from '@/domain/engine/money';
import { formatDate } from '@/domain/engine/simClock';
import { openTransaction } from '../actions';
import { useUi } from '@/state/uiStore';
import type { StockRow } from '@/domain/documents/types';

export function MMBE() {
  const g = useG((x) => x);
  const [mat, setMat] = useState('RM-1001');
  const m = g.materials.find((x) => x.id === mat)!;
  const rows = g.stock.filter((r) => r.material === mat);
  const t = stockByType(g, mat);
  const val = g.valuation.find((v) => v.material === mat);
  return (
    <TxFrame tcode="MMBE">
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Material" tech="MATNR">{(id) => <SelectF4 id={id} value={mat} onChange={setMat} options={matOptions(g, (x) => g.materials.find((mm) => mm.id === x)!.stocked)} />}</Field>
      </div>
      <div className="grid-3" style={{ marginBottom: 14 }}>
        <div className="stat-card"><span>Unrestricted-use</span><b>{fmtQty(t.UNR)}</b> <small>{m.baseUnit}</small></div>
        <div className="stat-card"><span>Quality inspection</span><b style={{ color: '#ffd18a' }}>{fmtQty(t.QI)}</b> <small>{m.baseUnit}</small></div>
        <div className="stat-card"><span>Blocked</span><b style={{ color: '#ff9a9d' }}>{fmtQty(t.BLK)}</b> <small>{m.baseUnit}</small></div>
      </div>
      {m.reorderPoint > 0 && (
        <div className={`callout ${t.UNR < m.reorderPoint ? 'warn' : 'ok'}`}>
          {t.UNR < m.reorderPoint ? '⚠' : '✔'} Unrestricted stock {fmtQty(t.UNR)} vs reorder point {fmtQty(m.reorderPoint)} · safety stock {fmtQty(m.safetyStock)} · daily usage {fmtQty(dailyRequirement(mat))} {m.baseUnit}.
        </div>
      )}
      <DataTable<StockRow>
        rows={rows}
        rowKey={(r) => `${r.sloc}|${r.batch}|${r.type}|${r.special ?? ''}`}
        empty="No stock for this material."
        columns={[
          { key: 'w', label: 'Plant', tech: 'WERKS', render: () => '1000' },
          { key: 's', label: 'Storage location', tech: 'LGORT', render: (r) => (r.special ? `Special stock O · ${r.specialVendor}` : r.sloc) },
          { key: 'b', label: 'Batch', tech: 'CHARG', render: (r) => <span className="mono">{r.batch || '—'}</span> },
          { key: 't', label: 'Stock type', tech: 'LABST/INSME/SPEME', render: (r) => (r.type === 'UNR' ? 'Unrestricted' : r.type === 'QI' ? 'Quality inspection' : 'Blocked') },
          { key: 'q', label: 'Quantity', num: true, render: (r) => fmtQty(r.qty) },
        ]}
      />
      {val && <p className="muted" style={{ marginTop: 10, fontSize: 12.5 }}>Valuation (MBEW): {fmtQty(val.qty)} {m.baseUnit} · {formatInr(val.valueInr)} · moving-average price {formatInr(val.qty ? val.valueInr / val.qty : 0, { decimals: 2 })}</p>}
    </TxFrame>
  );
}

export function MB52() {
  const g = useG((x) => x);
  const rows = g.valuation.map((v) => ({ ...v, t: stockByType(g, v.material), d: g.materials.find((m) => m.id === v.material)! }));
  return (
    <TxFrame tcode="MB52">
      <DataTable
        rows={rows}
        rowKey={(r) => r.material}
        columns={[
          { key: 'm', label: 'Material', tech: 'MATNR', render: (r) => <span className="mono">{r.material}</span> },
          { key: 'd', label: 'Description', render: (r) => r.d.description },
          { key: 'u', label: 'Unrestricted', tech: 'LABST', num: true, render: (r) => fmtQty(r.t.UNR) },
          { key: 'q', label: 'In QI', tech: 'INSME', num: true, render: (r) => fmtQty(r.t.QI) },
          { key: 'b', label: 'Blocked', tech: 'SPEME', num: true, render: (r) => fmtQty(r.t.BLK) },
          { key: 'v', label: 'Value', tech: 'SALK3', num: true, render: (r) => formatInr(r.valueInr) },
        ]}
      />
    </TxFrame>
  );
}

export function MB51() {
  const g = useG((x) => x);
  const [bwart, setBwart] = useState('');
  const [mat, setMat] = useState('');
  const rows = useMemo(() => {
    const out = [] as { doc: string; date: string; line: number; mv: string; mat: string; qty: number; sloc: string; batch: string; po: string; value: number }[];
    for (let i = g.matDocs.length - 1; i >= 0 && out.length < 300; i--) {
      const d = g.matDocs[i];
      for (const it of d.items) if ((!bwart || it.movementType === bwart) && (!mat || it.material === mat)) out.push({ doc: d.number, date: d.postingDate, line: it.line, mv: it.movementType, mat: it.material, qty: it.qty, sloc: it.sloc, batch: it.batch, po: it.po ?? '', value: it.valueInr });
    }
    return out;
  }, [g.matDocs, bwart, mat]);
  return (
    <TxFrame tcode="MB51">
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Movement type" tech="BWART">{(id) => <SelectF4 id={id} value={bwart} onChange={setBwart} placeholder="(all)" options={[{ value: '101', label: 'GR' }, { value: '122', label: 'Return to vendor' }, { value: '261', label: 'GI to production' }, { value: '321', label: 'QI → unrestricted' }, { value: '350', label: 'QI → blocked' }, { value: '541', label: 'To subcontractor' }, { value: '543', label: 'Consumption at subcontractor' }]} />}</Field>
        <Field label="Material" tech="MATNR">{(id) => <SelectF4 id={id} value={mat} onChange={setMat} placeholder="(all)" options={matOptions(g)} />}</Field>
      </div>
      <DataTable
        rows={rows}
        rowKey={(r) => `${r.doc}-${r.line}`}
        maxHeight={460}
        empty="No material documents yet."
        columns={[
          { key: 'd', label: 'Mat. doc.', tech: 'MBLNR', render: (r) => <span className="mono">{r.doc}</span> },
          { key: 'l', label: 'Item', tech: 'ZEILE', num: true, render: (r) => r.line },
          { key: 'date', label: 'Posting date', tech: 'BUDAT', render: (r) => r.date },
          { key: 'mv', label: 'MvT', tech: 'BWART', render: (r) => <span className="mono">{r.mv}</span> },
          { key: 'm', label: 'Material', tech: 'MATNR', render: (r) => r.mat },
          { key: 'q', label: 'Quantity', tech: 'MENGE', num: true, render: (r) => fmtQty(r.qty) },
          { key: 's', label: 'SLoc', tech: 'LGORT', render: (r) => r.sloc },
          { key: 'b', label: 'Batch', tech: 'CHARG', render: (r) => r.batch },
          { key: 'po', label: 'PO', tech: 'EBELN', render: (r) => <span className="mono">{r.po}</span> },
          { key: 'v', label: 'Amount', tech: 'DMBTR', num: true, render: (r) => formatInr(r.value) },
        ]}
      />
    </TxFrame>
  );
}

export function MD04() {
  const g = useG((x) => x);
  const [mat, setMat] = useState('RM-1001');
  const m = g.materials.find((x) => x.id === mat)!;
  const list = useMemo(() => stockRequirementsList(g, mat, 45), [g, mat]);
  const data = list.series.map((p) => ({ date: p.date.slice(5), projected: Math.round(p.projected) }));
  const suggested = Math.max(0, Math.ceil((m.maxStock - (list.series[0]?.projected ?? 0)) / 4000) * 4000);
  return (
    <TxFrame tcode="MD04" size="wide">
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Material" tech="MATNR">{(id) => <SelectF4 id={id} value={mat} onChange={setMat} options={matOptions(g, (x) => (g.materials.find((mm) => mm.id === x)!.reorderPoint ?? 0) > 0)} />}</Field>
      </div>
      <div className="obj-header">
        <Kv label="MRP type">VB — reorder point</Kv>
        <Kv label="Reorder point">{fmtQty(m.reorderPoint)}</Kv>
        <Kv label="Safety stock">{fmtQty(m.safetyStock)}</Kv>
        <Kv label="Daily requirement">{fmtQty(dailyRequirement(mat))}</Kv>
        <Kv label="Planned delivery">{m.plannedDeliveryDays} days</Kv>
      </div>
      {list.safetyCrossDate ? (
        <div className="callout warn">
          ⚠ Projected stock falls below safety stock on <b>{formatDate(list.safetyCrossDate)}</b>
          {list.shortageDate ? <> and runs out on <b>{formatDate(list.shortageDate)}</b></> : null}. Planned delivery time is {m.plannedDeliveryDays} days — order now.
          <button className="btn sm primary" style={{ marginLeft: 'auto' }} onClick={() => openTransaction('ME51N', { material: mat, qty: String(mat === 'RM-1001' ? 120000 : suggested) })}>Create PR</button>
        </div>
      ) : (
        <div className="callout ok">✔ No shortage within the next 45 days.</div>
      )}
      <div className="surface" style={{ height: 260, padding: '12px 8px 4px', marginBottom: 14 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ left: 10, right: 16, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="proj" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#14B8A6" stopOpacity={0.35} />
                <stop offset="1" stopColor="#14B8A6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1e2b3a" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: '#9FB0C3', fontSize: 11 }} interval={4} stroke="#263445" />
            <YAxis tick={{ fill: '#9FB0C3', fontSize: 11 }} stroke="#263445" tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
            <Tooltip contentStyle={{ background: '#0F1722', border: '1px solid #263445', borderRadius: 8 }} formatter={(v) => [fmtQty(Number(v)), 'Projected available']} />
            <ReferenceLine y={m.reorderPoint} stroke="#FF9F1C" strokeDasharray="5 4" label={{ value: 'Reorder point', fill: '#FF9F1C', fontSize: 11, position: 'insideTopRight' }} />
            <ReferenceLine y={m.safetyStock} stroke="#E5484D" strokeDasharray="5 4" label={{ value: 'Safety stock', fill: '#E5484D', fontSize: 11, position: 'insideBottomRight' }} />
            <Area type="stepAfter" dataKey="projected" stroke="none" fill="url(#proj)" />
            <Line type="stepAfter" dataKey="projected" stroke="#14B8A6" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <DataTable
        rows={list.elements.slice(0, 60)}
        rowKey={(r) => `${r.date}-${r.kind}-${r.ref}-${r.available}`}
        maxHeight={260}
        columns={[
          { key: 'd', label: 'Date', render: (r) => r.date },
          { key: 'k', label: 'MRP element', render: (r) => <span className="mono">{r.kind}</span> },
          { key: 'r', label: 'MRP element data', render: (r) => r.ref },
          { key: 'rc', label: 'Rec./reqd qty', num: true, render: (r) => (r.receipt ? `+${fmtQty(r.receipt)}` : r.requirement ? `−${fmtQty(r.requirement)}` : '') },
          { key: 'a', label: 'Available qty', num: true, render: (r) => <span style={{ color: r.available < m.safetyStock ? '#ff9a9d' : undefined }}>{fmtQty(Math.round(r.available))}</span> },
        ]}
      />
    </TxFrame>
  );
}

export function MD01N() {
  const g = useG((x) => x);
  const props = mrpProposals(g);
  const { error, submit } = useSubmit();
  return (
    <TxFrame tcode="MD01N" error={error} footer={<><span className="hint">Reorder-point planning (VB) for plant 1000</span><div className="spacer" style={{ flex: 1 }} /><button className="btn primary" onClick={() => submit({ type: 'MRP_RUN' }, { close: false })}>Run MRP Live</button></>}>
      <p className="muted">Materials below their reorder point (including open PRs and PO quantities in the pipeline):</p>
      <DataTable
        rows={props}
        rowKey={(r) => r.material}
        empty="✔ All materials are above their reorder points."
        columns={[
          { key: 'm', label: 'Material', render: (r) => <span className="mono">{r.material}</span> },
          { key: 'q', label: 'Proposed qty', num: true, render: (r) => fmtQty(r.qty) },
          { key: 'd', label: 'Delivery date', render: (r) => r.deliveryDate },
          { key: 'r', label: 'Reason', render: (r) => r.reason },
        ]}
      />
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Created requisitions appear in ME5A and need release (ME54N) if their value exceeds ₹10 lakh. <button className="btn sm ghost" onClick={() => useUi.getState().openTx('ME5A')}>Open ME5A</button></p>
    </TxFrame>
  );
}

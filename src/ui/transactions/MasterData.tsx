import { useState } from 'react';
import { Field, SelectF4, Tabs } from '../common/Form';
import { DataTable } from '../common/DataTable';
import { useG } from '../hooks';
import { TxFrame, Kv, ReadOnlyGrid, matOptions, vendorOptions, vendorName, fmtQty } from './shared';
import { paymentTermsInfo } from '@/domain/masterData/vendors';
import { storageLocations, purchasingGroups } from '@/domain/masterData/bom';
import { formatInr } from '@/domain/engine/money';
import { movingAveragePrice } from '@/domain/engine/engineCore';
import type { D } from '@/domain/engine/engineCore';
import type { GameState } from '@/domain/documents/types';

const map = (g: GameState, m: string) => movingAveragePrice(g as unknown as D, m);

export function MM03({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const [mat, setMat] = useState(params?.material ?? 'RM-1001');
  const [tab, setTab] = useState<'basic' | 'pur' | 'mrp' | 'qm' | 'acc'>('basic');
  const m = g.materials.find((x) => x.id === mat)!;
  const val = g.valuation.find((v) => v.material === mat);
  return (
    <TxFrame tcode="MM03">
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Material" tech="MATNR" help="F4 lists every material in plant 1000.">
          {(id) => <SelectF4 id={id} value={mat} onChange={setMat} options={matOptions(g)} />}
        </Field>
        <Field label="Plant" tech="WERKS">
          {() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>1000 — Pune EV Plant</div>}
        </Field>
      </div>
      <div className="obj-header">
        <Kv label="Material">{m.id}</Kv>
        <Kv label="Description">{m.description}</Kv>
        <Kv label="Type">{m.type}</Kv>
        <Kv label="Procurement">{m.procurement}</Kv>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'basic', label: 'Basic data 1' }, { id: 'pur', label: 'Purchasing' }, { id: 'mrp', label: 'MRP 1' }, { id: 'qm', label: 'Quality management' }, { id: 'acc', label: 'Accounting 1' }]} />
      {tab === 'basic' && <ReadOnlyGrid rows={[['Base unit', 'MEINS', m.baseUnit], ['Material type', 'MTART', m.type], ['Batch management', 'XCHPF', m.batchManaged ? 'Yes' : 'No'], ['Gross weight (kg)', 'BRGEW', m.weightKg], ['Notes', 'MAKTX', m.notes || '—']]} />}
      {tab === 'pur' && <ReadOnlyGrid rows={[['Purchasing group', 'EKGRP', `${m.purchasingGroup} — ${purchasingGroups[m.purchasingGroup]}`], ['Planned delivery time (days)', 'PLIFZ', m.plannedDeliveryDays], ['Source list required', 'KORDB', g.sourceList.some((s) => s.material === m.id) ? 'Yes' : 'No'], ['Procurement', 'BESKZ', m.procurement]]} />}
      {tab === 'mrp' && (
        <>
          <ReadOnlyGrid rows={[['MRP type', 'DISMM', m.reorderPoint ? 'VB — reorder-point planning' : 'ND — no planning'], ['Reorder point', 'MINBE', fmtQty(m.reorderPoint)], ['Safety stock', 'EISBE', fmtQty(m.safetyStock)], ['Maximum stock level', 'MABST', fmtQty(m.maxStock)], ['Lot size', 'DISLS', m.reorderPoint ? 'HB — replenish to maximum' : '—']]} />
          {m.reorderPoint > 0 && <div className="callout" style={{ marginTop: 12 }}>When unrestricted stock falls below <b>{fmtQty(m.reorderPoint)}</b>, MRP proposes an order up to <b>{fmtQty(m.maxStock)}</b>. The reorder point covers demand during the planned delivery time plus safety stock.</div>}
        </>
      )}
      {tab === 'qm' && <ReadOnlyGrid rows={[['Inspection setup', 'QMATV', m.qiOnGr ? 'Active — type 01 (GR for PO)' : 'Not active'], ['Post to inspection stock', 'INSMK', m.qiOnGr ? 'Yes' : 'No'], ['Specification', 'QPMK', m.id === 'RM-1001' ? 'Voltage 3.55–3.70 V · IR ≤ 25 mΩ · Capacity ≥ 4.85 Ah' : '—']]} />}
      {tab === 'acc' && <ReadOnlyGrid rows={[['Price control', 'VPRSV', m.valuation === 'V' ? 'V — moving average' : 'S — standard'], ['Moving-average price', 'VERPR', formatInr(map(g, m.id), { decimals: 2 })], ['Total stock', 'LBKUM', fmtQty(val?.qty ?? 0)], ['Total value', 'SALK3', formatInr(val?.valueInr ?? 0, { decimals: 2 })], ['Valuation class', 'BKLAS', m.type === 'HALB' ? '7900' : '3000']]} />}
    </TxFrame>
  );
}

export function BP({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const [vid, setVid] = useState(params?.vendor ?? 'V-100001');
  const [tab, setTab] = useState<'gen' | 'cc' | 'pur' | 'bank'>('gen');
  const v = g.vendors.find((x) => x.id === vid)!;
  const t = paymentTermsInfo[v.paymentTerms];
  return (
    <TxFrame tcode="BP">
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Business partner" tech="PARTNER" help="Suppliers are business partners with role FLVN00/FLVN01.">
          {(id) => <SelectF4 id={id} value={vid} onChange={setVid} options={vendorOptions(g)} />}
        </Field>
      </div>
      <div className="obj-header">
        <Kv label="Partner">{v.id}</Kv>
        <Kv label="Name">{v.name}</Kv>
        <Kv label="Country">{v.country} · {v.city}</Kv>
        <Kv label="Role">{v.role}</Kv>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'gen', label: 'General (BUT000/LFA1)' }, { id: 'cc', label: 'Company code 1000 (LFB1)' }, { id: 'pur', label: 'Purchasing org 1000 (LFM1)' }, { id: 'bank', label: 'Payment transactions' }]} />
      {tab === 'gen' && <ReadOnlyGrid rows={[['Name', 'NAME_ORG1', v.name], ['City', 'CITY1', v.city], ['Country', 'COUNTRY', v.country], ['Grouping', 'BU_GROUP', 'SUPL — Supplier']]} />}
      {tab === 'cc' && <ReadOnlyGrid rows={[['Reconciliation account', 'AKONT', '21000000 — Vendors'], ['Payment terms', 'ZTERM', `${v.paymentTerms} — ${t.label}`], ['Payment methods', 'ZWELS', 'T — bank transfer'], ['Check double invoice', 'REPRF', 'Yes']]} />}
      {tab === 'pur' && <ReadOnlyGrid rows={[['Order currency', 'WAERS', v.currency], ['Incoterms', 'INCO1', v.incoterms], ['GR-based invoice verification', 'WEBRE', 'Yes'], ['Evaluated receipt settlement', 'XERSY', v.ers ? 'Yes (ERS)' : 'No'], ['Purchasing group', 'EKGRP', v.purchasingGroup]]} />}
      {tab === 'bank' && <ReadOnlyGrid rows={[['Bank', 'BANKL', v.bank], ['Payment method', 'ZLSCH', 'T — bank transfer'], ['Location', '—', `${v.lat.toFixed(2)}°N, ${v.lon.toFixed(2)}°E`]]} />}
    </TxFrame>
  );
}

export function ME13() {
  const g = useG((x) => x);
  const [sel, setSel] = useState(g.infoRecords[0].id);
  const r = g.infoRecords.find((x) => x.id === sel)!;
  return (
    <TxFrame tcode="ME13">
      <div className="obj-header">
        <Kv label="Info record">{r.id}</Kv>
        <Kv label="Vendor">{r.vendor} · {vendorName(g, r.vendor)}</Kv>
        <Kv label="Material">{r.material}</Kv>
        <Kv label="Net price (EINE-NETPR)">{r.currency} {r.price.toLocaleString('en-IN')} / {r.per}</Kv>
        <Kv label="Planned delivery (APLFZ)">{r.plannedDeliveryDays} days</Kv>
      </div>
      <DataTable
        rows={g.infoRecords}
        rowKey={(x) => x.id}
        selected={sel}
        onRowClick={(x) => setSel(x.id)}
        columns={[
          { key: 'i', label: 'Info record', tech: 'INFNR', render: (x) => <span className="mono">{x.id}</span> },
          { key: 'v', label: 'Vendor', tech: 'LIFNR', render: (x) => `${x.vendor} · ${vendorName(g, x.vendor)}` },
          { key: 'm', label: 'Material', tech: 'MATNR', render: (x) => x.material },
          { key: 'p', label: 'Net price', tech: 'NETPR', num: true, render: (x) => `${x.currency} ${x.price.toLocaleString('en-IN')}` },
          { key: 'd', label: 'Pl. deliv.', tech: 'APLFZ', num: true, render: (x) => `${x.plannedDeliveryDays} d` },
          { key: 'q', label: 'Min. qty', tech: 'MINBM', num: true, render: (x) => fmtQty(x.minQty) },
        ]}
      />
    </TxFrame>
  );
}

export function ME03({ tcode = 'ME03' }: { tcode?: string }) {
  const g = useG((x) => x);
  const [mat, setMat] = useState('RM-1001');
  const rows = g.sourceList.filter((s) => s.material === mat);
  return (
    <TxFrame tcode={tcode}>
      {tcode === 'ME01' && <div className="callout">In this simulation the approved source list is part of the seed data (edit <span className="mono">src/domain/masterData/sourceList.ts</span>). ME01 shows it so you can check sources before ordering.</div>}
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <Field label="Material" tech="MATNR">{(id) => <SelectF4 id={id} value={mat} onChange={setMat} options={matOptions(g)} />}</Field>
        <Field label="Plant" tech="WERKS">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>1000</div>}</Field>
      </div>
      <DataTable
        rows={rows}
        rowKey={(x) => x.vendor}
        empty="No source list for this material — any vendor with an info record may supply it."
        columns={[
          { key: 'v', label: 'Vendor', tech: 'LIFNR', render: (x) => `${x.vendor} · ${vendorName(g, x.vendor)}` },
          { key: 'f', label: 'Fixed', tech: 'FLIFN', render: (x) => (x.fixed ? '✔ fixed' : '') },
          { key: 'b', label: 'Blocked', tech: 'NOTKZ', render: (x) => (x.blocked ? '✖ blocked' : '') },
          { key: 'from', label: 'Valid from', tech: 'VDATU', render: (x) => x.validFrom },
          { key: 'to', label: 'Valid to', tech: 'BDATU', render: (x) => x.validTo },
        ]}
      />
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Storage locations: {Object.entries(storageLocations).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>
    </TxFrame>
  );
}

import { useEffect, useState } from 'react';
import { Field, SelectF4, NumInput } from '../common/Form';
import { useG } from '../hooks';
import { TxFrame, Kv, fmtQty, useSubmit, vendorName } from './shared';
import { inspectionSpec } from '@/domain/engine/p2pEngine';
import { audio } from '@/audio/audio';
import { eventBus } from '@/state/eventBus';

export function QA32() {
  const g = useG((x) => x);
  const lots = g.inspLots.filter((l) => !l.resultsRecorded);
  const [lotNo, setLotNo] = useState(lots[0]?.number ?? '');
  const lot = g.inspLots.find((l) => l.number === lotNo);
  const [measured, setMeasured] = useState<number[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const { error, submit } = useSubmit();
  useEffect(() => setMeasured([]), [lotNo]);
  const measure = (i: number) =>
    new Promise<void>((resolve) => {
      setBusy(i);
      audio.play('scan');
      setTimeout(() => {
        setMeasured((m) => (m.includes(i) ? m : [...m, i]));
        setBusy(null);
        if (lot && !lot.samples[i].pass) audio.play('fail');
        resolve();
      }, 520);
    });
  const measureAll = async () => {
    if (!lot) return;
    eventBus.emit([{ type: 'InspectionResults', lot: lot.number, results: [] }]);
    for (let i = 0; i < lot.samples.length; i++) if (!measured.includes(i)) await measure(i);
  };
  const s = inspectionSpec;
  const all = lot ? measured.length === lot.samples.length : false;
  return (
    <TxFrame tcode="QA32" size="wide" error={error} footer={<><span className="hint">Spec: voltage {s.voltageMin}–{s.voltageMax} V · internal resistance ≤ {s.resistanceMax} mΩ · capacity ≥ {s.capacityMin} Ah</span><div style={{ flex: 1 }} /><button className="btn secondary" onClick={measureAll} disabled={!lot || all || busy !== null}>Measure all samples</button><button className="btn primary" disabled={!lot || !all} onClick={() => lot && submit({ type: 'RECORD_RESULTS', lot: lot.number })}>Save results</button></>}>
      {lots.length === 0 && <div className="callout ok">✔ No inspection lots are waiting for results.</div>}
      {lots.length > 0 && <div className="form-grid" style={{ marginBottom: 14 }}><Field label="Inspection lot" tech="PRUEFLOS">{(id) => <SelectF4 id={id} value={lotNo} onChange={setLotNo} options={lots.map((l) => ({ value: l.number, label: `${l.material} · batch ${l.batch} · ${fmtQty(l.qty)}` }))} />}</Field></div>}
      {lot && (
        <>
          <div className="obj-header">
            <Kv label="Lot">{lot.number}</Kv>
            <Kv label="Origin">01 — GR for PO {lot.po}</Kv>
            <Kv label="Batch">{lot.batch}</Kv>
            <Kv label="Lot quantity">{fmtQty(lot.qty)} EA · {lot.pallets} pallets</Kv>
            <Kv label="Sample">10 cells (1 per {Math.round(lot.pallets / 10)} pallets)</Kv>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>Click a sample to put it on the test bench (or measure all). Out-of-spec readings are highlighted.</p>
          <div className="samples">
            {lot.samples.map((sm, i) => {
              const done = measured.includes(i);
              const vOut = sm.voltage < s.voltageMin || sm.voltage > s.voltageMax;
              const rOut = sm.resistanceMOhm > s.resistanceMax;
              const cOut = sm.capacityAh < s.capacityMin;
              return (
                <button key={sm.sample} className={`sample ${busy === i ? 'measuring' : ''} ${done ? (sm.pass ? 'pass' : 'fail') : ''}`} style={{ textAlign: 'left', cursor: done ? 'default' : 'pointer' }} onClick={() => !done && busy === null && measure(i)} aria-label={`Sample ${sm.sample}, pallet ${sm.pallet}${done ? (sm.pass ? ', pass' : ', fail') : ', not measured'}`}>
                  <h5>
                    <span>#{sm.sample} · pallet {sm.pallet}</span>
                    <span>{done ? (sm.pass ? '✔' : '✖') : busy === i ? '…' : ''}</span>
                  </h5>
                  <dl>
                    <dt>Voltage</dt>
                    <dd className={done && vOut ? 'out' : ''}>{done ? `${sm.voltage.toFixed(2)} V` : '—'}</dd>
                    <dt>IR</dt>
                    <dd className={done && rOut ? 'out' : ''}>{done ? `${sm.resistanceMOhm.toFixed(1)} mΩ` : '—'}</dd>
                    <dt>Capacity</dt>
                    <dd className={done && cOut ? 'out' : ''}>{done ? `${sm.capacityAh.toFixed(2)} Ah` : '—'}</dd>
                  </dl>
                </button>
              );
            })}
          </div>
          {all && (
            <div className={`callout ${lot.samples.every((x) => x.pass) ? 'ok' : 'warn'}`} style={{ marginTop: 14 }}>
              {lot.samples.every((x) => x.pass) ? '✔ All samples within specification.' : `⚠ Pallet ${[...new Set(lot.samples.filter((x) => !x.pass).map((x) => x.pallet))].join(', ')} failed (high internal resistance, low capacity). Save the results, then reject that pallet in QA11.`}
            </div>
          )}
        </>
      )}
    </TxFrame>
  );
}

export function QA11() {
  const g = useG((x) => x);
  const lots = g.inspLots.filter((l) => l.resultsRecorded && !l.decision);
  const [lotNo, setLotNo] = useState(lots[0]?.number ?? '');
  const lot = g.inspLots.find((l) => l.number === lotNo);
  const failedPallets = lot ? [...new Set(lot.samples.filter((x) => !x.pass).map((x) => x.pallet))] : [];
  const suggestedReject = lot ? Math.min(lot.qty, failedPallets.length * 4000) : 0;
  const [rej, setRej] = useState<number | ''>(suggestedReject);
  useEffect(() => setRej(suggestedReject), [lotNo, suggestedReject]);
  const acc = lot ? lot.qty - (Number(rej) || 0) : 0;
  const { error, submit } = useSubmit();
  const code = !lot ? '' : Number(rej) === 0 ? 'A — Accept' : acc === 0 ? 'R — Reject' : 'P — Partial acceptance';
  return (
    <TxFrame tcode="QA11" error={error} size="medium" footer={<><span className="hint">321 / 350 change the stock type only — <b>no accounting entry</b>.</span><div style={{ flex: 1 }} /><button className="btn primary" disabled={!lot} onClick={() => lot && submit({ type: 'USAGE_DECISION', lot: lot.number, acceptedQty: acc, rejectedQty: Number(rej) || 0 })}>Save usage decision</button></>}>
      {lots.length === 0 && <div className="callout">No lots with recorded results are waiting for a decision. {g.inspLots.some((l) => !l.resultsRecorded) ? 'Record results in QA32 first.' : ''}</div>}
      {lots.length > 0 && <div className="form-grid" style={{ marginBottom: 14 }}><Field label="Inspection lot" tech="PRUEFLOS">{(id) => <SelectF4 id={id} value={lotNo} onChange={setLotNo} options={lots.map((l) => ({ value: l.number, label: `${l.material} · ${l.batch}` }))} />}</Field></div>}
      {lot && (
        <>
          <div className="obj-header">
            <Kv label="Lot">{lot.number}</Kv>
            <Kv label="Vendor">{vendorName(g, g.pos.find((p) => p.number === lot.po)?.vendor ?? '')}</Kv>
            <Kv label="Results">{lot.samples.filter((x) => x.pass).length}/10 pass</Kv>
            <Kv label="UD code (VCODE)">{code}</Kv>
          </div>
          {failedPallets.length > 0 && <div className="callout warn">⚠ Failed sample(s) on pallet {failedPallets.join(', ')}. Recommended: reject {fmtQty(suggestedReject)} EA ({failedPallets.length} pallet × 4,000) and accept the rest.</div>}
          <div className="form-grid">
            <Field label="To unrestricted (321)" tech="LMENGE01">{(id) => <NumInput id={id} value={acc} onChange={() => undefined} readOnly />}</Field>
            <Field label="To blocked stock (350)" tech="LMENGE04" help="Rejected quantity. Return it to the vendor with MIGO 122.">{(id) => <NumInput id={id} value={rej} onChange={setRej} />}</Field>
          </div>
        </>
      )}
    </TxFrame>
  );
}

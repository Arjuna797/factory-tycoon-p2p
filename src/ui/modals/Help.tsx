import { useState } from 'react';
import { Modal } from '../common/Modal';
import { glossary } from '@/config/glossary';
import { disclaimer } from '@/config/credits';
import { zones } from '@/scene/layout';
import { useUi } from '@/state/uiStore';
import { openTransaction } from '../actions';
import { useGame } from '@/state/gameStore';

export const shortcuts: [string, string][] = [
  ['T', 'Focus the command field'],
  ['1 … 0', 'Fly to a zone (see list)'],
  ['Space', 'Pause / resume the simulation clock'],
  ['[  /  ]', 'Slower / faster simulation speed'],
  ['N', 'Skip to the next scheduled event'],
  ['Esc', 'Close the current screen / open the pause menu'],
  ['Shift + S', 'Quick save (Slot 1)'],
  ['Shift + L', 'Quick load (Slot 1)'],
  ['H', 'Help, glossary and controls'],
  ['K', 'KPI dashboard'],
  ['D', 'Document flow'],
  ['Mouse', 'Left-drag orbit · right-drag pan · wheel zoom (touch: drag / pinch)'],
];

const flow = ['MD04', 'ME51N', 'ME54N', 'ME41', 'ME47', 'ME49', 'ME21N', 'ME29N', 'ME9F', 'MIGO', 'QA32', 'QA11', 'MIRO', 'MRBR', 'F110'];

export function HelpModal() {
  const [tab, setTab] = useState<'play' | 'flow' | 'zones' | 'controls' | 'glossary' | 'about'>('play');
  const [q, setQ] = useState('');
  const close = () => useUi.getState().setModal(null);
  const inGame = useGame((s) => !!s.game);
  const terms = glossary.filter((t) => !q || `${t.term} ${t.short} ${t.definition}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title="How to play" onClose={close} size="medium">
      <div className="tabs" role="tablist">
        {([['play', 'Basics'], ['flow', 'P2P flow'], ['zones', 'Zones'], ['controls', 'Controls'], ['glossary', 'Glossary'], ['about', 'Disclaimer']] as const).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{l}</button>
        ))}
      </div>
      {tab === 'play' && (
        <div style={{ lineHeight: 1.65, color: '#c9d6e3' }}>
          <p>You run procurement at <b>VoltRide Mobility, Plant 1000 (Pune)</b>. The line consumes parts every game hour; when lithium-cell stock falls below the reorder point an amber beacon lights up. Drive the full <b>Procure-to-Pay</b> cycle using real SAP T-codes and watch the 3D plant react to every document.</p>
          <ol>
            <li>Read the <b>objectives</b> (right panel). The current step is highlighted.</li>
            <li>Type the T-code in the <b>command field</b> (top-left, press <span className="kbd">T</span>) or click a zone label in the plant.</li>
            <li>The <b>Transaction Card</b> explains why the step exists, what came before and after, the inputs, and exactly what changes when you save — documents, tables, stock, accounting and the 3D event.</li>
            <li>Fill the screen and press <b>Save/Post</b>. The status bar at the bottom confirms (✔), warns (⚠) or explains errors (✖).</li>
            <li>Use <b>Next event</b> (top bar) to fast-forward to quotation replies, ship arrival, invoices and trucks.</li>
            <li>Open <b>Document flow</b>, <b>Data model</b>, <b>SE16N</b> and <b>T-accounts</b> (top-bar icons) to see the data you created.</li>
          </ol>
          <p className="muted">Accounting entries are simplified for learning and carry a “Simplified” badge.</p>
        </div>
      )}
      {tab === 'flow' && (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {flow.map((t, i) => (
              <span key={t} style={{ display: 'contents' }}>
                <button className="btn sm" onClick={() => inGame && openTransaction(t)}><span className="mono">{t}</span></button>
                {i < flow.length - 1 && <span className="faint">→</span>}
              </span>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 14, lineHeight: 1.6 }}>Stock below reorder point → requisition → release → RFQs → quotations → price comparison → purchase order → release & send → goods receipt to QI → inspection results → usage decision (accept 321 / reject 350 → return 122) → invoice with 3-way match (blocked → MRBR) → payment run. Later chapters add scheduling agreements with ERS (ME31L/ME38/MRRL), subcontracting (ME21N L / ME2O 541 / MIGO 101+543), consumables (K) and services (D + ML81N).</p>
        </div>
      )}
      {tab === 'zones' && (
        <div className="table-wrap" style={{ maxHeight: 480 }}>
          <table className="dt">
            <thead><tr><th>Key</th><th>Zone</th><th>What happens there</th><th>T-codes</th></tr></thead>
            <tbody>{zones.map((z) => <tr key={z.id}><td>{z.hotkey ? <span className="kbd">{z.hotkey}</span> : '—'}</td><td>{z.name}</td><td style={{ whiteSpace: 'normal' }}>{z.blurb}</td><td className="mono" style={{ whiteSpace: 'normal', fontSize: 11.5 }}>{z.tcodes.join(' ')}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {tab === 'controls' && (
        <div className="table-wrap">
          <table className="dt">
            <tbody>{shortcuts.map(([k, d]) => <tr key={k}><td style={{ width: 160 }}><span className="kbd">{k}</span></td><td>{d}</td></tr>)}</tbody>
          </table>
          <p className="muted" style={{ fontSize: 12.5, padding: '0 10px' }}>Shortcuts avoid browser keys (no F5/Ctrl combos) and are ignored while you type in a field.</p>
        </div>
      )}
      {tab === 'glossary' && (
        <>
          <input className="input" placeholder="Search terms…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search glossary" style={{ marginBottom: 12 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {terms.map((t) => (
              <div key={t.term} className="surface" style={{ padding: 12 }}>
                <b>{t.term}</b> <span className="chip" style={{ marginLeft: 6 }}>{t.short}</span>
                <div className="muted" style={{ marginTop: 6, lineHeight: 1.5 }}>{t.definition}</div>
                {t.tcodes && <div className="mono" style={{ marginTop: 6, fontSize: 11.5, color: 'var(--primary)' }}>{t.tcodes.join(' · ')}</div>}
              </div>
            ))}
          </div>
        </>
      )}
      {tab === 'about' && <p style={{ lineHeight: 1.6, color: '#c9d6e3' }}>{disclaimer}</p>}
    </Modal>
  );
}

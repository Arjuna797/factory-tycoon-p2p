import { useMemo, useState } from 'react';
import { tAccounts } from '@/domain/tables/documentFlow';
import { glAccountLabel, glAccountNumber } from '@/domain/tables/projections';
import { accountingCheatSheet } from '@/domain/engine/postingRules';
import { grirBalance } from '@/domain/engine/scoring';
import { formatInr } from '@/domain/engine/money';
import { Modal } from '../common/Modal';
import { Field, SelectF4 } from '../common/Form';
import { Simplified } from '../common/Chips';
import { useG } from '../hooks';
import { useUi } from '@/state/uiStore';
import { vendorName } from '../transactions/shared';

const order = ['INVENTORY_RM', 'INVENTORY_SF', 'GRIR', 'FREIGHT_CLR', 'CUSTOMS_CLR', 'VENDOR', 'BANK', 'INPUT_TAX', 'EXCH_DIFF', 'PRICE_DIFF', 'CONSUMPTION', 'COSTCENTER_EXP', 'CASH_DISCOUNT', 'REVENUE', 'DOWNTIME_COST', 'HOLDING_COST'];

export function TAccountsView() {
  const g = useG((x) => x);
  const close = () => useUi.getState().openView(null);
  const [po, setPo] = useState(g.story.storyPo ?? '');
  const accounts = useMemo(() => tAccounts(g, po ? { po } : undefined).sort((a, b) => order.indexOf(a.account) - order.indexOf(b.account)), [g, po]);
  const grir = po ? grirBalance(g, po) : grirBalance(g);
  return (
    <Modal title="T-account viewer" onClose={close} size="wide" headExtra={<Simplified />}>
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <Field label="Scope">{(id) => <SelectF4 id={id} value={po} onChange={setPo} placeholder="Whole company (all postings)" options={[...g.pos].reverse().map((p) => ({ value: p.number, label: `PO · ${vendorName(g, p.vendor)} · ${p.items[0].material}` }))} />}</Field>
        <div className={`callout ${Math.abs(grir) < 0.01 ? 'ok' : 'warn'}`} style={{ margin: 0, alignSelf: 'end' }}>
          GR/IR balance {po ? `for ${po}` : '(all POs)'}: <b>{formatInr(grir, { decimals: 2 })}</b> {Math.abs(grir) < 0.01 ? '✔ cleared' : grir < 0 ? '— goods received, not yet invoiced' : '— invoiced, not yet received'}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12 }}>
        {accounts.map((t) => (
          <div key={t.account} className="surface" style={{ padding: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #34475c', paddingBottom: 6, marginBottom: 6 }}>
              <b>{glAccountLabel(t.account)}</b>
              <span className="mono faint">{glAccountNumber(t.account)}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
              <div style={{ borderRight: '2px solid #34475c', paddingRight: 6 }}>
                <div className="faint" style={{ fontSize: 10 }}>DEBIT</div>
                {t.entries.filter((e) => e.dc === 'D').slice(-6).map((e, i) => <div key={i} title={`${e.doc} · ${e.text}`} style={{ display: 'flex', justifyContent: 'space-between' }}><span className="faint">{e.doc.slice(-4)}</span><span>{e.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span></div>)}
              </div>
              <div style={{ paddingLeft: 6 }}>
                <div className="faint" style={{ fontSize: 10 }}>CREDIT</div>
                {t.entries.filter((e) => e.dc === 'C').slice(-6).map((e, i) => <div key={i} title={`${e.doc} · ${e.text}`} style={{ display: 'flex', justifyContent: 'space-between' }}><span className="faint">{e.doc.slice(-4)}</span><span>{e.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span></div>)}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, paddingTop: 6, borderTop: '1px solid #263445', fontSize: 12.5 }}>
              <span className="muted">Balance</span>
              <b style={{ color: Math.abs(t.balance) < 0.01 ? '#5ee0a6' : undefined }}>{formatInr(Math.abs(t.balance), { decimals: 2 })} {Math.abs(t.balance) < 0.01 ? '' : t.balance > 0 ? 'Dr' : 'Cr'}</b>
            </div>
          </div>
        ))}
        {accounts.length === 0 && <div className="empty surface">No postings yet.</div>}
      </div>
      <h3 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', margin: '20px 0 8px' }}>Accounting cheat sheet</h3>
      <div className="table-wrap">
        <table className="dt">
          <thead><tr><th>Event</th><th>Entry (simplified)</th></tr></thead>
          <tbody>{accountingCheatSheet.map((r) => <tr key={r.event}><td>{r.event}</td><td className="mono" style={{ whiteSpace: 'normal' }}>{r.entry}</td></tr>)}</tbody>
        </table>
      </div>
    </Modal>
  );
}

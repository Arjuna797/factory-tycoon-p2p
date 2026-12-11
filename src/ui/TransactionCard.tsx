import { registry } from '@/domain/transactions/registry';
import { isUnlocked } from '@/domain/transactions/unlocks';
import { storySteps } from '@/domain/transactions/steps';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';
import { DocChip, Simplified, TAccountMini } from './common/Chips';
import { openTransaction } from './actions';
import { useG } from './hooks';
import { zoneById } from '@/scene/layout';

export function currentStepOf(completed: string[], chapter: number) {
  return storySteps.find((s) => s.chapter === chapter && !completed.includes(s.id) && !s.optional) ?? storySteps.find((s) => s.chapter === chapter && !completed.includes(s.id));
}

export function TransactionCard() {
  const cardTcode = useUi((s) => s.cardTcode);
  const mode = useG((g) => g.mode);
  const chapter = useG((g) => g.story.chapter);
  const completed = useG((g) => g.story.completed);
  const wording = useSettings((s) => s.wording);
  const setSettings = useSettings((s) => s.set);
  const step = mode === 'story' ? currentStepOf(completed, chapter) : undefined;
  const tcode = cardTcode ?? (step && registry[step.tcode] ? step.tcode : 'MM03');
  const def = registry[tcode];
  if (!def) return null;
  const locked = !isUnlocked(def.tcode, mode, chapter);
  const chip = (t: string | undefined, label: string) => {
    const d = t ? registry[t] : undefined;
    const lk = d ? !isUnlocked(d.tcode, mode, chapter) : true;
    return (
      <button className="flow-chip" disabled={!d} onClick={() => d && openTransaction(d.tcode)} title={d ? (lk ? `Unlocks in Chapter ${d.unlockChapter}` : `Open ${d.tcode}`) : undefined}>
        <small>{label}</small>
        <span className="mono">{d ? d.tcode : '—'}</span>
        <span className="faint" style={{ fontSize: 11 }}>{d ? (lk ? `🔒 Unlocks in Ch. ${d.unlockChapter}` : d.name) : 'Start of flow'}</span>
      </button>
    );
  };
  return (
    <section className="txcard" aria-label={`Transaction card ${def.tcode}`} data-tour="txcard">
      <div className="txcard-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="txcard-code">{def.tcode}</div>
          <div className="txcard-name">{def.name}</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <span className="chip module">{def.module}</span>
            {def.doc && <DocChip kind={def.doc} />}
            <span className="chip">{zoneById[def.zone]?.short}</span>
            {locked && <span className="chip warn">🔒 Chapter {def.unlockChapter > 10 ? 'Free Play' : def.unlockChapter}</span>}
          </div>
        </div>
        <div className="toggle" role="group" aria-label="Wording">
          <button aria-pressed={wording === 'simple'} onClick={() => setSettings({ wording: 'simple' })}>Simple</button>
          <button aria-pressed={wording === 'sap'} onClick={() => setSettings({ wording: 'sap' })}>SAP</button>
        </div>
      </div>
      <div>
        <h4>Why this step</h4>
        <p>{def.why[wording]}</p>
        <p className="analogy">“{def.analogy}”</p>
      </div>
      <div className="flow-chips">
        {chip(def.prev[0], 'Previous')}
        <span className="faint" aria-hidden>→</span>
        {chip(def.next[0], 'Next')}
      </div>
      <div>
        <h4>Inputs needed</h4>
        <div className="inputs-list">
          {def.inputs.map((i) => (
            <span key={i.tech} title={`${i.tech} — ${i.help}`}>
              {wording === 'sap' ? <b className="mono" style={{ fontSize: 10.5 }}>{i.tech} </b> : null}
              {i.label}
            </span>
          ))}
        </div>
      </div>
      <div>
        <h4>When you save</h4>
        <dl className="save-grid">
          <dt>Documents</dt>
          <dd>{def.onSave.documents}</dd>
          <dt>Tables</dt>
          <dd className="mono" style={{ fontSize: 11.5 }}>{def.onSave.tables.join(' · ') || '—'}</dd>
          <dt>Stock</dt>
          <dd>{def.onSave.stock}</dd>
          <dt>Status</dt>
          <dd>{def.onSave.status}</dd>
          <dt>3D event</dt>
          <dd>{def.onSave.event3d}</dd>
          <dt>Accounting</dt>
          <dd>
            {def.onSave.accounting === 'none' ? (
              <span className="muted">No accounting entry</span>
            ) : (
              <>
                <TAccountMini entries={def.onSave.accounting} />
                <div style={{ marginTop: 6 }}>
                  <Simplified />
                </div>
              </>
            )}
          </dd>
        </dl>
      </div>
      {def.errors.length > 0 && (
        <div>
          <h4>Common errors & fixes</h4>
          <ul className="errors-list">
            {def.errors.map((e) => (
              <li key={e.msg}>
                ✖ {e.msg}
                <span>→ {e.fix}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!locked && (
        <button className="btn primary" onClick={() => openTransaction(def.tcode)}>
          Open {def.tcode}
        </button>
      )}
    </section>
  );
}

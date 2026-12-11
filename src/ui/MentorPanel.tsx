import { useState } from 'react';
import { chapters, stepsOfChapter, FINAL_CHAPTER } from '@/domain/transactions/steps';
import { isStepRequired } from '@/domain/engine/engineCore';
import { registry } from '@/domain/transactions/registry';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';
import { useGame } from '@/state/gameStore';
import { openTransaction } from './actions';
import { useG, useDispatch } from './hooks';
import { currentStepOf } from './TransactionCard';
import { Icon } from './common/Icon';

export function MentorPanel() {
  const game = useGame((s) => s.game!);
  const mode = useG((g) => g.mode);
  const chapter = useG((g) => g.story.chapter);
  const completed = useG((g) => g.story.completed);
  const hints = useSettings((s) => s.hints && s.experience !== 'expert');
  const difficulty = useG((g) => g.difficulty);
  const dispatch = useDispatch();
  const flyTo = useUi((s) => s.flyTo);
  const setQuiz = useUi((s) => s.setQuiz);
  const [hint, setHint] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  if (mode !== 'story' || chapter > FINAL_CHAPTER) {
    return (
      <section className="mentor" aria-label="Objectives">
        <div className="mentor-head">
          <div className="avatar" aria-hidden>AR</div>
          <div>
            <b>{mode === 'practice' ? 'Practice Lab' : 'Free Play'}</b>
            <div className="muted" style={{ fontSize: 12 }}>Ananya Rao · Head of Procurement</div>
          </div>
        </div>
        <p className="mentor-quote">
          {mode === 'practice'
            ? 'Every T-code is open and sample documents are waiting: a tyre delivery at the gate, a blocked invoice, an inspection lot awaiting its usage decision, a scheduling agreement, a subcontracting PO and a service PO. Experiment freely.'
            : 'Keep the line running and cash healthy. Watch the reorder alarms, use MD01N MRP Live, capture cash discounts and keep GR/IR clean. Random market events are active.'}
        </p>
      </section>
    );
  }
  const info = chapters.find((c) => c.chapter === chapter)!;
  const steps = stepsOfChapter(chapter);
  const current = currentStepOf(completed, chapter);
  return (
    <section className="mentor" aria-label="Chapter objectives" data-tour="mentor">
      <div className="mentor-head">
        <div className="avatar" aria-hidden>AR</div>
        <div style={{ flex: 1 }}>
          <div className="faint" style={{ fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700 }}>Chapter {chapter} of {FINAL_CHAPTER}</div>
          <b>{info.title}</b>
        </div>
        <button className="icon-btn" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand objectives' : 'Collapse objectives'}>
          <Icon name={collapsed ? 'down' : 'x'} size={14} />
        </button>
      </div>
      <div className="chapter-bar" aria-hidden>
        {Array.from({ length: FINAL_CHAPTER }, (_, i) => (
          <i key={i} className={i + 1 < chapter ? 'done' : i + 1 === chapter ? 'cur' : ''} />
        ))}
      </div>
      {!collapsed && (
        <>
          <p className="mentor-quote">{info.mentor}</p>
          <ol className="checklist">
            {steps.map((s) => {
              const done = completed.includes(s.id);
              const required = isStepRequired(game, s.id);
              const cur = current?.id === s.id;
              return (
                <li key={s.id} className={`${done ? 'done' : ''} ${cur ? 'current' : ''}`}>
                  <span className="tick" aria-hidden>{done ? '✓' : ''}</span>
                  <button
                    style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: registry[s.tcode] ? 'pointer' : 'default', color: 'inherit' }}
                    onClick={() => {
                      flyTo(s.zone);
                      if (registry[s.tcode] && s.id !== '2.1') openTransaction(s.tcode);
                    }}
                    aria-label={`${done ? 'Done' : cur ? 'Current' : 'To do'}: ${s.title}`}
                  >
                    <div>
                      <span className="mono" style={{ color: 'var(--primary)', fontSize: 11.5, marginRight: 6 }}>{s.tcode}</span>
                      {s.title}
                    </div>
                    {cur && <div className="muted" style={{ fontSize: 12, marginTop: 3, lineHeight: 1.45 }}>{s.objective}</div>}
                  </button>
                  {s.optional && !required ? <span className="opt">optional</span> : <span />}
                </li>
              );
            })}
          </ol>
          <div className="inline-actions">
            {hints && difficulty !== 'auditor' && current && (
              <button
                className="btn sm ghost"
                onClick={() => {
                  dispatch({ type: 'HINT_USED' });
                  setHint(`${current.objective} Zone: open it from the ${current.zone} hotspot, or type ${current.tcode} in the command field.`);
                }}
              >
                <Icon name="info" size={14} /> Hint
              </button>
            )}
            {chapter > 1 && (
              <button className="btn sm ghost" onClick={() => setQuiz(chapter - 1)}>
                <Icon name="graduation" size={14} /> Quiz: Chapter {chapter - 1}
              </button>
            )}
          </div>
          {hint && <div className="callout">{hint}</div>}
        </>
      )}
    </section>
  );
}

import { useState } from 'react';
import { Modal } from '../common/Modal';
import { Icon } from '../common/Icon';
import { credits, disclaimer, developedByLine } from '@/config/credits';
import { quizzes } from '@/config/quiz';
import { chapters } from '@/domain/transactions/steps';
import { useUi } from '@/state/uiStore';
import { useGame } from '@/state/gameStore';
import { useSettings } from '@/state/settingsStore';
import { createNewGame } from '@/domain/engine/newGame';
import { createPracticeState } from '@/domain/engine/practice';
import type { Difficulty, GameMode } from '@/domain/documents/types';
import { Logo } from '../TopBar';
import { quickSave } from './SaveLoad';

export function CreditsModal() {
  const close = () => useUi.getState().setModal(null);
  return (
    <Modal title="About & credits" onClose={close} size="narrow">
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <Logo size={56} />
        <h2 style={{ margin: '10px 0 2px' }}>Factory Tycoon: P2P Edition</h2>
        <div className="muted">SAP MM Procure-to-Pay, taught through an EV plant</div>
      </div>
      <div className="surface" style={{ padding: 14, lineHeight: 1.7 }}>
        <div><span className="muted">Developed by</span> <b>{credits.developer}</b></div>
        <div><span className="muted">Role</span> {credits.role}</div>
        <div><span className="muted">Institution</span> {credits.institution}</div>
        {credits.guide && <div><span className="muted">Guide</span> {credits.guide}</div>}
        <div><span className="muted">Year</span> {credits.year}</div>
        <div><span className="muted">Source</span> <a href={credits.github} target="_blank" rel="noreferrer">{credits.github.replace('https://', '')}</a></div>
        <div className="muted" style={{ marginTop: 6, fontSize: 12.5 }}>{credits.builtWith}</div>
      </div>
      <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.6, marginTop: 14 }}>Fonts: Inter and JetBrains Mono (SIL Open Font License). All 3D models are procedurally generated; all sounds are synthesised for this project. Libraries: React, three.js, React Three Fiber, drei, postprocessing, GSAP, Framer Motion, React Flow, Recharts, Zustand, Immer, Zod, Howler, idb-keyval (MIT/ISC licences).</p>
      <p style={{ fontSize: 12.5, lineHeight: 1.6, color: '#c9d6e3' }}>{disclaimer}</p>
    </Modal>
  );
}

export function PauseMenu() {
  const ui = useUi();
  const quit = useGame((s) => s.quit);
  const close = () => ui.setModal(null);
  const item = (icon: Parameters<typeof Icon>[0]['name'], label: string, on: () => void) => (
    <button className="menu-btn" onClick={on}><span className="ic"><Icon name={icon} /></span>{label}</button>
  );
  return (
    <Modal title="Paused" onClose={close} size="narrow">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {item('play', 'Resume', close)}
        {item('save', 'Quick save (Slot 1)', () => { quickSave(); close(); })}
        {item('folder', 'Save / load…', () => ui.setModal('save'))}
        {item('settings', 'Settings', () => ui.setModal('settings'))}
        {item('help', 'How to play & glossary', () => ui.setModal('help'))}
        {item('graduation', 'Replay the tutorial', () => { close(); ui.setTutorial(0); })}
        {item('star', 'About & credits', () => ui.setModal('credits'))}
        {item('exit', 'Quit to main menu', () => { quickSave().finally(() => { quit(); ui.setModal(null); ui.closeTx(); ui.openView(null); ui.setScreen('menu'); }); })}
      </div>
      <p className="faint" style={{ fontSize: 12, marginTop: 14 }}>{developedByLine}</p>
    </Modal>
  );
}

export function NewGameModal({ hasProgress }: { hasProgress: boolean }) {
  const ui = useUi();
  const start = useGame((s) => s.start);
  const settings = useSettings();
  const [mode, setMode] = useState<GameMode>('story');
  const [difficulty, setDifficulty] = useState<Difficulty>('professional');
  const [exp, setExp] = useState<'new' | 'expert'>(settings.experience ?? 'new');
  const [confirm, setConfirm] = useState(false);
  const begin = () => {
    if (hasProgress && !confirm) {
      setConfirm(true);
      return;
    }
    const seed = Math.floor(Math.random() * 1e9);
    const state = mode === 'practice' ? createPracticeState(seed) : createNewGame({ mode, difficulty, seed });
    settings.set({ experience: exp, hints: exp === 'new' });
    start(state);
    ui.setModal(null);
    ui.setScreen('game');
    if (!settings.skipIntro) ui.setCinematic('intro');
    else if (exp === 'new' && !settings.tutorialDone) ui.setTutorial(0);
  };
  const card = (active: boolean, on: () => void, title: string, body: string) => (
    <button className="surface" onClick={on} aria-pressed={active} style={{ padding: 14, textAlign: 'left', cursor: 'pointer', borderColor: active ? 'var(--primary)' : undefined, background: active ? 'var(--primary-soft)' : undefined }}>
      <b>{title}</b>
      <div className="muted" style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.45 }}>{body}</div>
    </button>
  );
  return (
    <Modal title="New game" onClose={() => ui.setModal(null)} size="medium" footer={<><span className="hint">{confirm ? '⚠ This replaces the game in progress (your saves are kept).' : ''}</span><div style={{ flex: 1 }} /><button className={`btn lg ${confirm ? 'danger' : 'primary'}`} onClick={begin}>{confirm ? 'Yes, start new game' : 'Start'}</button></>}>
      <h3 className="faint" style={{ fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 8px' }}>Your SAP experience</h3>
      <div className="grid-2" style={{ marginBottom: 18 }}>
        {card(exp === 'new', () => setExp('new'), "I'm new to SAP", 'Full guided tutorial, hints and plain-language explanations.')}
        {card(exp === 'expert', () => setExp('expert'), 'I know SAP', 'Short tour, no hints, SAP terminology.')}
      </div>
      <h3 className="faint" style={{ fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 8px' }}>Mode</h3>
      <div className="grid-3" style={{ marginBottom: 18 }}>
        {card(mode === 'story', () => setMode('story'), 'Story', '10 chapters from master data to vendor evaluation.')}
        {card(mode === 'free', () => setMode('free'), 'Free Play', 'Tycoon sandbox — all T-codes, random events, MRP Live.')}
        {card(mode === 'practice', () => setMode('practice'), 'Practice Lab', 'Sample documents waiting at every step.')}
      </div>
      {mode !== 'practice' && (
        <>
          <h3 className="faint" style={{ fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 8px' }}>Difficulty</h3>
          <div className="grid-3">
            {card(difficulty === 'learner', () => setDifficulty('learner'), 'Learner', 'Wide tolerances (5%), hints on, few random events.')}
            {card(difficulty === 'professional', () => setDifficulty('professional'), 'Professional', 'Default: 2% price tolerance, realistic events.')}
            {card(difficulty === 'auditor', () => setDifficulty('auditor'), 'Auditor', 'Tight tolerances (0.5%), no hints, frequent events.')}
          </div>
        </>
      )}
    </Modal>
  );
}

export function QuizModal() {
  const ch = useUi((s) => s.quizChapter) ?? 1;
  const qs = quizzes[ch] ?? [];
  const [answers, setAnswers] = useState<(number | null)[]>(qs.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const score = answers.filter((a, i) => a === qs[i].answer).length;
  return (
    <Modal title={`Quiz — Chapter ${ch}: ${chapters.find((c) => c.chapter === ch)?.title}`} onClose={() => useUi.getState().setQuiz(null)} size="medium" footer={<><span className="hint">{submitted ? `Score: ${score} / ${qs.length}` : 'Optional — not part of your grade.'}</span><div style={{ flex: 1 }} />{!submitted ? <button className="btn primary" disabled={answers.some((a) => a === null)} onClick={() => setSubmitted(true)}>Check answers</button> : <button className="btn" onClick={() => useUi.getState().setQuiz(null)}>Close</button>}</>}>
      {qs.map((q, i) => (
        <fieldset key={i} className="surface" style={{ padding: 12, marginBottom: 10, border: '1px solid var(--border)' }}>
          <legend style={{ fontWeight: 600, padding: '0 6px' }}>{i + 1}. {q.q}</legend>
          {q.options.map((o, j) => {
            const correct = submitted && j === q.answer;
            const wrong = submitted && answers[i] === j && j !== q.answer;
            return (
              <label key={j} className="check" style={{ display: 'flex', padding: '4px 0', color: correct ? '#5ee0a6' : wrong ? '#ff8a8e' : undefined }}>
                <input type="radio" name={`q${i}`} disabled={submitted} checked={answers[i] === j} onChange={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))} />
                {o} {correct ? '✔' : wrong ? '✖' : ''}
              </label>
            );
          })}
          {submitted && <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{q.why}</div>}
        </fieldset>
      ))}
    </Modal>
  );
}

export function Scorecard() {
  const sc = useUi((s) => s.scorecard);
  const ui = useUi();
  if (!sc) return null;
  const info = chapters.find((c) => c.chapter === sc.chapter);
  const bars: [string, number][] = [['Process compliance', sc.compliance], ['Cost', sc.cost], ['Timeliness', sc.timeliness], ['Quality', sc.quality], ['Cash management', sc.cash]];
  return (
    <Modal title={`Procurement Audit — Chapter ${sc.chapter}`} onClose={() => ui.setScorecard(null)} size="narrow" footer={<><button className="btn" onClick={() => { ui.setScorecard(null); ui.setQuiz(sc.chapter); }}>Take the quiz</button><div style={{ flex: 1 }} /><button className="btn primary" onClick={() => ui.setScorecard(null)}>{sc.chapter < 10 ? `Continue to Chapter ${sc.chapter + 1}` : 'Enter Free Play'}</button></>}>
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <div className="score-ring" style={{ '--p': sc.total } as React.CSSProperties}>
          <div><div><b>{sc.grade}</b><div className="muted" style={{ fontSize: 12 }}>{sc.total} / 100</div></div></div>
        </div>
        <h3 style={{ margin: '12px 0 2px' }}>{info?.title}</h3>
        <div className="muted" style={{ fontSize: 13 }}>{info?.brief}</div>
      </div>
      {bars.map(([l, v]) => (
        <div className="bar-row" key={l}><span>{l}</span><span className="bar"><i style={{ width: `${v}%` }} /></span><b className="num">{v}</b></div>
      ))}
    </Modal>
  );
}

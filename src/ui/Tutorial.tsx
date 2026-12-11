import { useEffect, useState } from 'react';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';

interface Mark {
  target?: string;
  title: string;
  body: string;
  expert?: boolean;
}

const marks: Mark[] = [
  { title: 'Welcome to Plant 1000', body: 'This is a live digital twin of an EV scooter plant. Drag with the left mouse button to orbit, right-drag to pan and scroll to zoom. On touch: drag and pinch.' },
  { target: '[data-tour="zones"]', title: 'Zones of the plant', body: 'Purchasing, the dock, the quality lab, the store, the lines, finance… Click a zone (or press 1–0) and the camera flies there. Zone labels in 3D are clickable too.' },
  { target: '[data-tour="command"]', title: 'Command field', body: 'Type any T-code — e.g. MM03 — and press Enter. /n works too. Press T anywhere to jump here. Locked T-codes tell you which chapter unlocks them.', expert: true },
  { target: '[data-tour="txcard"]', title: 'The Transaction Card', body: 'For every T-code: why it exists, the previous and next step, the inputs, and exactly what happens when you save — documents, tables, stock, accounting and the 3D event. Toggle Simple / SAP wording.', expert: true },
  { target: '[data-tour="mentor"]', title: 'Your objectives', body: 'Ananya Rao, Head of Procurement, sets the chapter goals. The highlighted step is next — click it to open the right T-code.' },
  { target: '[data-tour="clock"]', title: 'Game time', body: 'Pause, 1×, 5× or 20×. Next event fast-forwards to the next quotation, ship arrival, invoice or truck. The clock pauses while a transaction screen is open.', expert: true },
  { target: '[data-tour="views"]', title: 'See the data', body: 'Document flow, the SAP data model (ER diagram), the SE16N data browser, T-accounts, KPIs and the shipment map — all built from the documents you post.' },
  { target: '[data-tour="inbox"]', title: 'Inbox & saving', body: 'Vendor quotations and invoices arrive in the inbox. The game autosaves after every step; the save icon and Shift+S give you manual slots and JSON export. You are ready — start with MM03!' },
];

export function Tutorial() {
  const step = useUi((s) => s.tutorialStep);
  const setStep = useUi((s) => s.setTutorial);
  const expert = useSettings((s) => s.experience === 'expert');
  const setSettings = useSettings((s) => s.set);
  const list = expert ? marks.filter((m) => m.expert) : marks;
  const [rect, setRect] = useState<DOMRect | null>(null);
  const mark = step !== null ? list[step] : undefined;
  useEffect(() => {
    if (!mark?.target) {
      setRect(null);
      return;
    }
    const upd = () => setRect(document.querySelector(mark.target!)?.getBoundingClientRect() ?? null);
    upd();
    const t = setInterval(upd, 400);
    return () => clearInterval(t);
  }, [mark]);
  if (step === null || !mark) return null;
  const finish = () => {
    setStep(null);
    setSettings({ tutorialDone: true });
  };
  const pad = 6;
  const cardStyle: React.CSSProperties = rect
    ? rect.left > window.innerWidth / 2
      ? { top: Math.min(rect.top, window.innerHeight - 240), left: Math.max(12, rect.left - 360) }
      : rect.top > window.innerHeight / 2
        ? { top: Math.max(12, rect.top - 220), left: Math.min(rect.left, window.innerWidth - 360) }
        : { top: Math.min(rect.bottom + 14, window.innerHeight - 230), left: Math.min(rect.left, window.innerWidth - 360) }
    : { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
  return (
    <>
      <div className="coach-hole" style={rect ? { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 } : { top: '50%', left: '50%', width: 0, height: 0 }} />
      <div className="coach-card glass" style={cardStyle} role="dialog" aria-live="polite" aria-label={mark.title}>
        <div className="faint" style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>Tutorial · {step + 1} / {list.length}</div>
        <h3>{mark.title}</h3>
        <p>{mark.body}</p>
        <div className="row">
          <button className="btn sm ghost" onClick={finish}>Skip tutorial</button>
          <div style={{ flex: 1 }} />
          {step > 0 && <button className="btn sm" onClick={() => setStep(step - 1)}>Back</button>}
          {step < list.length - 1 ? <button className="btn sm primary" onClick={() => setStep(step + 1)} autoFocus>Next</button> : <button className="btn sm primary" onClick={finish} autoFocus>Start playing</button>}
        </div>
      </div>
    </>
  );
}

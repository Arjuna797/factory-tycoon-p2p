import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useUi } from '@/state/uiStore';
import { credits } from '@/config/credits';
import { audio } from '@/audio/audio';
import { Logo } from '@/ui/TopBar';

const tips = [
  ['MIGO', 'posts goods receipts — with quality inspection active, stock lands in QI stock first.'],
  ['ME21N', 'creates a commitment, not a liability: no accounting entry until the goods arrive.'],
  ['MIRO', 'performs the 3-way match: PO price, GR quantity and the invoice.'],
  ['F110', 'pays everything due before the next run date — and grabs cash discounts.'],
  ['MD04', 'shows the day your stock will run out. Planned delivery time for cells: 35 days.'],
  ['GR/IR', 'should net to zero after a complete cycle. Check it in the T-account viewer.'],
  ['MRRL', 'creates invoices from goods receipts — the vendor never sends one (ERS).'],
];

export function Splash() {
  const setScreen = useUi((s) => s.setScreen);
  const [p, setP] = useState(0);
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setP((x) => Math.min(100, x + 4 + Math.random() * 9)), 110);
    const tt = setInterval(() => setTip((x) => (x + 1) % tips.length), 2600);
    return () => {
      clearInterval(t);
      clearInterval(tt);
    };
  }, []);
  const ready = p >= 100;
  useEffect(() => {
    if (!ready) return;
    const go = () => {
      audio.unlock();
      setScreen('menu');
    };
    window.addEventListener('keydown', go, { once: true });
    window.addEventListener('pointerdown', go, { once: true });
    return () => {
      window.removeEventListener('keydown', go);
      window.removeEventListener('pointerdown', go);
    };
  }, [ready, setScreen]);
  return (
    <motion.div className="splash" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
      <div className="splash-inner">
        <div className="logo-mark"><Logo size={72} /></div>
        <h1 className="title">Factory Tycoon: <em>P2P Edition</em></h1>
        <p className="subtitle">Run a living EV plant. Master SAP MM Procure-to-Pay.</p>
        <div className="progress" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label="Loading"><i style={{ width: `${p}%` }} /></div>
        <p className="tip" aria-live="polite"><b>{tips[tip][0]}</b> {tips[tip][1]}</p>
        {ready ? <div className="press">Click or press any key to continue</div> : <div className="press" style={{ opacity: 0.4, animation: 'none' }}>Preparing the plant…</div>}
        <div className="devby">Developed by <b>{credits.developer}</b> · {credits.institution} · {credits.year}</div>
      </div>
    </motion.div>
  );
}

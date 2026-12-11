import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useUi } from '@/state/uiStore';
import { useGame } from '@/state/gameStore';
import { useSettings } from '@/state/settingsStore';
import { readAllMeta, readSlot, type SlotId } from '@/persistence/storage';
import type { SaveMeta } from '@/persistence/saveSchema';
import { createPracticeState } from '@/domain/engine/practice';
import { credits } from '@/config/credits';
import { formatDate } from '@/domain/engine/simClock';
import { Icon, type IconName } from '@/ui/common/Icon';

export function MainMenu() {
  const ui = useUi();
  const start = useGame((s) => s.start);
  const settings = useSettings();
  const [latest, setLatest] = useState<{ slot: SlotId; meta: SaveMeta } | null>(null);
  useEffect(() => {
    readAllMeta().then((m) => {
      const best = (Object.entries(m) as [SlotId, SaveMeta][]).sort((a, b) => b[1].savedAt - a[1].savedAt)[0];
      if (best) setLatest({ slot: best[0], meta: best[1] });
    });
  }, []);
  const cont = async () => {
    if (!latest) return;
    try {
      const f = await readSlot(latest.slot);
      if (f) {
        start(f.state);
        ui.setScreen('game');
      }
    } catch (e) {
      ui.setStatus({ severity: 'error', text: (e as Error).message });
    }
  };
  const practice = () => {
    start(createPracticeState(Math.floor(Math.random() * 1e9)));
    ui.setScreen('game');
  };
  const item = (icon: IconName, label: string, sub: string, on: () => void, disabled = false) => (
    <button className="menu-btn" onClick={on} disabled={disabled}>
      <span className="ic"><Icon name={icon} /></span>
      <span>
        {label}
        <small>{sub}</small>
      </span>
    </button>
  );
  return (
    <div className="menu">
      <motion.nav className="menu-panel glass" aria-label="Main menu" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: [0.33, 1, 0.68, 1] }}>
        <div className="eyebrow">VoltRide Mobility · Plant 1000</div>
        <h1 className="title">Factory Tycoon: <em>P2P Edition</em></h1>
        <p className="subtitle">A cinematic simulation of the complete SAP MM Procure-to-Pay cycle — from a reorder alarm on the cell racks to the payment run.</p>
        {item('play', 'Continue', latest ? `${latest.meta.name} · ${latest.meta.mode === 'story' ? `Chapter ${latest.meta.chapter}` : latest.meta.mode} · ${formatDate(latest.meta.gameDate)}` : 'No saved game yet', cont, !latest)}
        {item('factory', 'New game', 'Story, Free Play or Practice Lab', () => ui.setModal('newgame'))}
        {item('folder', 'Load game', 'Slots, autosave or import a .json save', () => ui.setModal('load'))}
        {item('graduation', 'Practice Lab', 'Every T-code open, sample documents ready', practice)}
        {item('book', 'How to play', 'Controls, P2P flow, zones and glossary', () => ui.setModal('help'))}
        {item('settings', 'Settings', `Graphics ${settings.quality} · sound ${settings.muted ? 'off' : 'on'}`, () => ui.setModal('settings'))}
        {item('star', 'Credits', 'About this project', () => ui.setModal('credits'))}
        <div className="menu-foot">
          Developed by <b>{credits.developer}</b> · {credits.institution}
          <br />
          {credits.role} · {credits.year}
          <br />
          <span style={{ fontSize: 11 }}>Independent educational project — not affiliated with SAP SE.</span>
          <p className="mobile-note">Best experienced on desktop.</p>
        </div>
      </motion.nav>
      <div className="menu-right">
        <motion.div className="menu-badge glass" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.5 }}>
          <b style={{ color: 'var(--text)' }}>Live digital twin</b> — 300+ scooters, an assembly line, high-bay racks and a holographic sourcing table, all rendered in real time in your browser.
        </motion.div>
      </div>
    </div>
  );
}

import { Modal } from '../common/Modal';
import { useSettings, type Quality } from '@/state/settingsStore';
import { useUi } from '@/state/uiStore';
import { useGame } from '@/state/gameStore';
import { audio } from '@/audio/audio';

export function SettingsModal() {
  const s = useSettings();
  const close = () => useUi.getState().setModal(null);
  const difficulty = useGame((g) => g.game?.difficulty);
  const row = (label: string, hint: string, control: React.ReactNode) => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
      <div><b>{label}</b><div className="muted" style={{ fontSize: 12.5 }}>{hint}</div></div>
      {control}
    </div>
  );
  const seg = <T extends string | number>(value: T, options: [T, string][], on: (v: T) => void) => (
    <div className="toggle" role="group">{options.map(([v, l]) => <button key={String(v)} aria-pressed={value === v} onClick={() => on(v)}>{l}</button>)}</div>
  );
  return (
    <Modal title="Settings" onClose={close} size="narrow">
      {row('Graphics quality', 'Shadows, ambient occlusion, bloom, resolution and instance counts.', seg<Quality>(s.quality, [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], (q) => s.set({ quality: q, autoQuality: false })))}
      {row('Auto-adjust quality', 'Lower quality automatically if the frame rate drops.', <input type="checkbox" className="check" checked={s.autoQuality} onChange={(e) => s.set({ autoQuality: e.target.checked })} aria-label="Auto-adjust quality" />)}
      {row('Sound', 'Mute is on by default.', <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => s.set({ volume: Number(e.target.value) })} aria-label="Volume" /><button className="btn sm" onClick={() => { audio.unlock(); s.set({ muted: !s.muted }); }}>{s.muted ? 'Unmute' : 'Mute'}</button></div>)}
      {row('Captions for sounds', 'Shows a text caption whenever an alarm or cue plays.', <input type="checkbox" checked={s.captions} onChange={(e) => s.set({ captions: e.target.checked })} aria-label="Captions" />)}
      {row('Reduced motion', 'Replaces camera flights with quick fades and calms animations.', <input type="checkbox" checked={s.reducedMotion} onChange={(e) => s.set({ reducedMotion: e.target.checked })} aria-label="Reduced motion" />)}
      {row('Text size', 'Scales all interface text.', seg<number>(s.textScale, [[0.9, 'S'], [1, 'M'], [1.12, 'L'], [1.25, 'XL']], (v) => s.set({ textScale: v })))}
      {row('Wording', 'Plain-language explanations or SAP terminology in the Transaction Card.', seg(s.wording, [['simple', 'Explain simply'], ['sap', 'SAP terms']], (v) => s.set({ wording: v })))}
      {row('Pause clock in transactions', 'Freezes game time while a transaction screen is open.', <input type="checkbox" checked={s.pauseInTransactions} onChange={(e) => s.set({ pauseInTransactions: e.target.checked })} aria-label="Pause clock in transactions" />)}
      {row('Smart hints', 'Hint button in the objectives panel (always off in Auditor difficulty).', <input type="checkbox" checked={s.hints} onChange={(e) => s.set({ hints: e.target.checked })} aria-label="Hints" />)}
      {difficulty && <p className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>Difficulty for this game: <b>{difficulty}</b> (chosen when starting a new game).</p>}
    </Modal>
  );
}

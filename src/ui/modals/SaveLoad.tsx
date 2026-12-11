import { useEffect, useRef, useState } from 'react';
import { Modal } from '../common/Modal';
import { Icon } from '../common/Icon';
import { useGame } from '@/state/gameStore';
import { useUi } from '@/state/uiStore';
import { SLOTS, readAllMeta, writeSlot, readSlot, deleteSlot, exportSaveJson, importSaveJson, type SlotId } from '@/persistence/storage';
import type { SaveMeta } from '@/persistence/saveSchema';
import { captureThumbnail } from '@/scene/capture';
import { formatDate } from '@/domain/engine/simClock';
import { formatInr } from '@/domain/engine/money';
import { audio } from '@/audio/audio';

const fmtTime = (s: number) => `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;

export async function quickSave(): Promise<void> {
  const g = useGame.getState().game;
  if (!g) return;
  await writeSlot('slot1', g, captureThumbnail());
  useUi.getState().setStatus({ severity: 'success', text: 'Quick-saved to Slot 1' });
  audio.play('success');
}

export async function quickLoad(): Promise<void> {
  try {
    const f = await readSlot('slot1');
    if (!f) {
      useUi.getState().setStatus({ severity: 'warning', text: 'Slot 1 is empty — nothing to quick-load.' });
      return;
    }
    useGame.getState().start(f.state);
    useUi.getState().setScreen('game');
    useUi.getState().setStatus({ severity: 'success', text: 'Quick-loaded Slot 1' });
  } catch (e) {
    useUi.getState().setStatus({ severity: 'error', text: (e as Error).message });
  }
}

export function SaveLoadModal({ mode }: { mode: 'save' | 'load' }) {
  const game = useGame((s) => s.game);
  const start = useGame((s) => s.start);
  const ui = useUi();
  const [metas, setMetas] = useState<Partial<Record<SlotId, SaveMeta>>>({});
  const [tab, setTab] = useState<'save' | 'load'>(game ? mode : 'load');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState<SlotId | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => readAllMeta().then(setMetas);
  useEffect(() => {
    refresh();
  }, []);
  const close = () => ui.setModal(null);
  const save = async (slot: SlotId) => {
    if (!game) return;
    if (metas[slot] && confirm !== slot) {
      setConfirm(slot);
      return;
    }
    await writeSlot(slot, game, captureThumbnail());
    setConfirm(null);
    setMsg({ ok: true, text: `Saved to ${slot === 'auto' ? 'autosave' : `Slot ${slot.slice(-1)}`}.` });
    audio.play('success');
    refresh();
  };
  const load = async (slot: SlotId) => {
    try {
      const f = await readSlot(slot);
      if (!f) return;
      start(f.state);
      ui.setScreen('game');
      ui.setModal(null);
      ui.setStatus({ severity: 'success', text: `Loaded ${f.meta.name} — ${formatDate(f.meta.gameDate)}` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };
  const exportFile = () => {
    if (!game) return;
    const blob = new Blob([exportSaveJson(game)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `factory-tycoon-p2p-${game.mode}-ch${game.story.chapter}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importFile = async (file: File) => {
    try {
      const f = importSaveJson(await file.text());
      start(f.state);
      ui.setScreen('game');
      ui.setModal(null);
      ui.setStatus({ severity: 'success', text: 'Save file imported and validated.' });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };
  return (
    <Modal title="Save & Load" onClose={close} size="medium">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'save'} disabled={!game} onClick={() => setTab('save')}>Save game</button>
        <button role="tab" aria-selected={tab === 'load'} onClick={() => setTab('load')}>Load game</button>
      </div>
      {msg && <div className={`callout ${msg.ok ? 'ok' : 'bad'}`}>{msg.ok ? '✔' : '✖'} {msg.text}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
        {SLOTS.filter((s) => tab === 'load' || s !== 'auto').map((slot) => {
          const m = metas[slot];
          return (
            <div key={slot} className="surface" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ aspectRatio: '16 / 8', background: m?.thumbnail ? `center / cover url(${m.thumbnail})` : 'linear-gradient(135deg, #12202e, #0b131c)', display: 'grid', placeItems: 'center', color: 'var(--text-faint)' }}>{!m?.thumbnail && (m ? 'No preview' : 'Empty slot')}</div>
              <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <b>{slot === 'auto' ? 'Autosave' : `Slot ${slot.slice(-1)}`}</b>
                {m ? (
                  <span className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                    {m.mode === 'story' ? (m.chapter > 10 ? 'Story complete' : `Chapter ${m.chapter}`) : m.mode === 'free' ? 'Free Play' : 'Practice Lab'} · {formatDate(m.gameDate)}
                    <br />Cash {formatInr(m.cashInr, { compact: true })} · played {fmtTime(m.playtimeSec)}
                    <br />Saved {new Date(m.savedAt).toLocaleString()}
                  </span>
                ) : (
                  <span className="faint" style={{ fontSize: 12.5 }}>—</span>
                )}
                <div className="inline-actions" style={{ marginTop: 6 }}>
                  {tab === 'save' ? (
                    <button className={`btn sm ${confirm === slot ? 'danger' : 'primary'}`} onClick={() => save(slot)}>{confirm === slot ? 'Overwrite? Click again' : 'Save here'}</button>
                  ) : (
                    <button className="btn sm primary" disabled={!m} onClick={() => load(slot)}>Load</button>
                  )}
                  {m && slot !== 'auto' && tab === 'save' && <button className="btn sm ghost" onClick={async () => { await deleteSlot(slot); refresh(); }} aria-label="Delete save"><Icon name="trash" size={14} /></button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="inline-actions" style={{ marginTop: 16 }}>
        <button className="btn" disabled={!game} onClick={exportFile}><Icon name="download" size={15} /> Export save (.json)</button>
        <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="upload" size={15} /> Import save</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        <span className="muted" style={{ fontSize: 12 }}>Saves live in this browser (IndexedDB). Autosave runs after every completed step and every 2 minutes. Quick save <span className="kbd">Shift</span>+<span className="kbd">S</span>, quick load <span className="kbd">Shift</span>+<span className="kbd">L</span>.</span>
      </div>
    </Modal>
  );
}

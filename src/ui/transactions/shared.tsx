import { useState, type ReactNode } from 'react';
import { registry } from '@/domain/transactions/registry';
import type { Command } from '@/domain/engine/commands';
import type { GameState } from '@/domain/documents/types';
import { useUi } from '@/state/uiStore';
import { useGame } from '@/state/gameStore';
import { audio } from '@/audio/audio';
import { Modal } from '../common/Modal';
import { DocChip } from '../common/Chips';
import { Icon } from '../common/Icon';
import { dateOf } from '@/domain/engine/simClock';
import type { Option } from '../common/Form';

export function TxFrame({ tcode, children, footer, size = 'default', error, title }: { tcode: string; children: ReactNode; footer?: ReactNode; size?: 'narrow' | 'medium' | 'wide' | 'default'; error?: string | null; title?: string }) {
  const def = registry[tcode];
  const close = useUi((s) => s.closeTx);
  const setCard = useUi((s) => s.setCard);
  return (
    <Modal
      tcode={tcode}
      title={title ?? def?.name ?? tcode}
      onClose={close}
      size={size}
      footer={footer}
      headExtra={
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {def?.doc && <DocChip kind={def.doc} />}
          <span className="chip module">{def?.module}</span>
          <button className="btn sm ghost" onClick={() => setCard(tcode)} title="Show the Transaction Card for this T-code">
            <Icon name="info" size={14} /> Card
          </button>
        </div>
      }
    >
      {error && (
        <div className="callout bad" role="alert">
          <b>✖</b> {error}
        </div>
      )}
      {children}
    </Modal>
  );
}

/** Dispatches a command; on success optionally closes the screen, on failure returns the message for inline display. */
export function useSubmit() {
  const [error, setError] = useState<string | null>(null);
  const dispatch = useGame((s) => s.dispatch);
  const close = useUi((s) => s.closeTx);
  const submit = (cmd: Command, opts: { close?: boolean } = { close: true }) => {
    const r = dispatch(cmd);
    if (!r) return false;
    if (r.ok) {
      setError(null);
      audio.play(r.message.severity === 'warning' ? 'warning' : 'success');
      if (opts.close !== false) close();
      return true;
    }
    setError(r.message.text);
    audio.play('warning');
    return false;
  };
  return { error, setError, submit };
}

export const todayOf = (g: GameState) => dateOf(g.now);
export const matOptions = (g: GameState, filter?: (id: string) => boolean): Option[] => g.materials.filter((m) => !filter || filter(m.id)).map((m) => ({ value: m.id, label: m.description }));
export const vendorOptions = (g: GameState, filter?: (id: string) => boolean): Option[] => g.vendors.filter((v) => !filter || filter(v.id)).map((v) => ({ value: v.id, label: v.name }));
export const vendorName = (g: GameState, id: string) => g.vendors.find((v) => v.id === id)?.name ?? id;
export const fmtQty = (n: number) => n.toLocaleString('en-IN');

export function Kv({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="kv">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  );
}

export function ReadOnlyGrid({ rows }: { rows: [string, string, ReactNode][] }) {
  return (
    <div className="form-grid">
      {rows.map(([label, tech, value]) => (
        <div className="field" key={label}>
          <label title={`Technical name: ${tech}`}>
            {label} <span className="tech">{tech}</span>
          </label>
          <div className="input mono" style={{ display: 'flex', alignItems: 'center', overflow: 'hidden', whiteSpace: 'nowrap' }} aria-readonly>
            {value}
          </div>
        </div>
      ))}
    </div>
  );
}

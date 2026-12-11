import { useMemo, useRef, useState, useEffect } from 'react';
import { registry, allTcodes } from '@/domain/transactions/registry';
import { isUnlocked } from '@/domain/transactions/unlocks';
import { useUi } from '@/state/uiStore';
import { openTransaction } from './actions';
import { useG } from './hooks';
import { Icon } from './common/Icon';

export const focusCommandField = () => document.getElementById('command-field')?.focus();

export function CommandField() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const mode = useG((g) => g.mode);
  const chapter = useG((g) => g.story.chapter);
  const recent = useUi((s) => s.recent);
  const favourites = useUi((s) => s.favourites);
  const toggleFav = useUi((s) => s.toggleFavourite);
  const ref = useRef<HTMLInputElement>(null);
  const clean = q.trim().toUpperCase().replace(/^\/[NO]/, '');
  const results = useMemo(() => {
    if (!clean) return [];
    return allTcodes
      .map((t) => registry[t])
      .filter((d) => d.tcode.startsWith(clean) || d.name.toUpperCase().includes(clean))
      .sort((a, b) => Number(b.tcode.startsWith(clean)) - Number(a.tcode.startsWith(clean)))
      .slice(0, 10);
  }, [clean]);
  useEffect(() => setSel(0), [clean]);
  const go = (t: string) => {
    if (openTransaction(t)) {
      setQ('');
      setOpen(false);
      ref.current?.blur();
    }
  };
  return (
    <div className="cmd" data-tour="command">
      <div className="cmd-input">
        <Icon name="search" size={16} className="faint" />
        <input
          id="command-field"
          ref={ref}
          value={q}
          placeholder="Type a T-code, e.g. ME21N  (T)"
          aria-label="Command field: type a transaction code and press Enter"
          aria-autocomplete="list"
          aria-expanded={open && results.length > 0}
          aria-controls="cmd-results"
          autoComplete="off"
          spellCheck={false}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setSel((s) => Math.min(s + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSel((s) => Math.max(s - 1, 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              go(results[sel]?.tcode.startsWith(clean) || !registry[clean] ? (results[sel]?.tcode ?? clean) : clean);
            } else if (e.key === 'Escape') {
              setQ('');
              ref.current?.blur();
            }
          }}
        />
        <span className="kbd">↵</span>
      </div>
      {open && results.length > 0 && (
        <div className="cmd-pop glass" id="cmd-results" role="listbox">
          {results.map((d, i) => {
            const locked = !isUnlocked(d.tcode, mode, chapter);
            return (
              <div key={d.tcode} role="option" aria-selected={i === sel} className={`cmd-item ${locked ? 'locked' : ''}`} onMouseDown={(e) => { e.preventDefault(); go(d.tcode); }}>
                <span className="mono">{d.tcode}</span>
                <span>{d.name}</span>
                <span className="faint" style={{ fontSize: 11 }}>{locked ? `🔒 Ch. ${d.unlockChapter > 10 ? 'Free' : d.unlockChapter}` : d.module}</span>
              </div>
            );
          })}
        </div>
      )}
      <div className="quick-row" aria-label="Favourite and recent T-codes">
        {favourites.map((t) => (
          <button key={`f${t}`} onClick={() => go(t)} onContextMenu={(e) => { e.preventDefault(); toggleFav(t); }} title={`${registry[t]?.name ?? t} — right-click to unpin`}>
            ★ {t}
          </button>
        ))}
        {recent.filter((t) => !favourites.includes(t)).slice(0, 4).map((t) => (
          <button key={`r${t}`} onClick={() => go(t)} onContextMenu={(e) => { e.preventDefault(); toggleFav(t); }} title={`${registry[t]?.name ?? t} — right-click to pin`}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

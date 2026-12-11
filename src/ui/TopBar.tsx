import { useGame } from '@/state/gameStore';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';
import { formatDate, formatGameTime, dateOf } from '@/domain/engine/simClock';
import { formatInr } from '@/domain/engine/money';
import { computeKpis } from '@/domain/engine/scoring';
import { gameConfig } from '@/config/gameConfig';
import { Icon } from './common/Icon';
import { useG, useDispatch } from './hooks';
import { useMemo } from 'react';
import { audio } from '@/audio/audio';

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14B8A6" />
          <stop offset="1" stopColor="#3B82F6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#0F1722" stroke="#263445" />
      <path d="M14 44V24l10-6v8l10-6v8l10-6v22z" fill="url(#lg)" />
      <path d="M36 30l-5 9h5l-2 8 8-11h-5l3-6z" fill="#F4F8FF" />
    </svg>
  );
}

export function TopBar() {
  const now = useG((g) => g.now);
  const speed = useG((g) => g.speed);
  const cash = useG((g) => g.cashInr);
  const mode = useG((g) => g.mode);
  const chapter = useG((g) => g.story.chapter);
  const kpiKey = useG((g) => `${Math.floor(g.now / 60)}|${g.stock.length}|${g.openItems.length}|${g.production.lineStopped}`);
  const game = useGame((s) => s.game!);
  const kpis = useMemo(() => computeKpis(game), [kpiKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const unreadAlerts = useG((g) => g.alerts.filter((a) => !a.read).length);
  const unreadInbox = useG((g) => g.inbox.filter((m) => !m.read && m.at <= g.now).length);
  const lineStopped = useG((g) => g.production.lineStopped);
  const dispatch = useDispatch();
  const skip = useGame((s) => s.skipToNextEvent);
  const ui = useUi();
  const settings = useSettings();
  const setSpeed = (s: 0 | 1 | 5 | 20) => {
    audio.play('click');
    dispatch({ type: 'SET_SPEED', speed: s });
  };
  const cov = kpis.cellCoverageDays;
  return (
    <header className="topbar glass" data-tour="topbar">
      <div className="brand">
        <Logo />
        <div>
          VoltRide Mobility
          <small className="mono">CC {gameConfig.companyCode} · Plant {gameConfig.plant} · {mode === 'story' ? (chapter > 10 ? 'Story complete' : `Chapter ${chapter}`) : mode === 'free' ? 'Free Play' : 'Practice Lab'}</small>
        </div>
      </div>
      <div className="sep" />
      <div className="group" data-tour="clock">
        <div className="clock">
          <b>{formatGameTime(now)}</b>
          <div className="muted">{formatDate(dateOf(now))}</div>
        </div>
        <div className="speed" role="group" aria-label="Simulation speed">
          <button aria-pressed={speed === 0} onClick={() => setSpeed(0)} title="Pause (Space)" aria-label="Pause">
            <Icon name="pause" size={13} />
          </button>
          {([1, 5, 20] as const).map((s) => (
            <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)} title={`${s}× speed ([ / ])`}>
              {s}×
            </button>
          ))}
        </div>
        <button className="btn sm" onClick={() => { audio.play('click'); skip(); }} title="Fast-forward to the next scheduled event (N)">
          <Icon name="skip" size={13} /> Next event
        </button>
      </div>
      <div className="sep" />
      <div className="kpi cash">
        <span>Cash</span>
        <b>{formatInr(cash, { compact: true })}</b>
      </div>
      <div className="kpi">
        <span>Line</span>
        <b className={lineStopped ? 'bad' : kpis.lineUptimePct < 95 ? 'warn' : 'good'}>{lineStopped ? 'STOPPED' : `${kpis.lineUptimePct}%`}</b>
      </div>
      <div className="kpi">
        <span>Cell cover</span>
        <b className={cov < 10 ? 'bad' : cov < 30 ? 'warn' : 'good'}>{Number.isFinite(cov) ? `${cov} d` : '—'}</b>
      </div>
      <div className="kpi optional">
        <span>OTIF</span>
        <b>{kpis.otifPct}%</b>
      </div>
      <div className="spacer" />
      <div className="group" data-tour="views">
        <button className="icon-btn" title="Document flow" aria-label="Document flow" onClick={() => ui.openView('docflow')}>
          <Icon name="flow" />
        </button>
        <button className="icon-btn" title="Data model (ER diagram)" aria-label="Data model" onClick={() => ui.openView('datamodel')}>
          <Icon name="data" />
        </button>
        <button className="icon-btn" title="SE16N data browser" aria-label="SE16N data browser" onClick={() => ui.openView('se16n')}>
          <Icon name="table" />
        </button>
        <button className="icon-btn" title="T-accounts" aria-label="T-accounts" onClick={() => ui.openView('taccounts')}>
          <Icon name="money" />
        </button>
        <button className="icon-btn" title="KPI dashboard (K)" aria-label="KPI dashboard" onClick={() => ui.openView('kpi')}>
          <Icon name="chart" />
        </button>
        <button className="icon-btn" title="Shipment tracker / world map" aria-label="World map" onClick={() => ui.openView('map')}>
          <Icon name="map" />
        </button>
      </div>
      <div className="sep" />
      <div className="group">
        <button className="icon-btn badge-dot" data-count={unreadInbox} title="Inbox" aria-label={`Inbox, ${unreadInbox} unread`} onClick={() => ui.setInbox(!ui.inboxOpen)} data-tour="inbox">
          <Icon name="mail" />
        </button>
        <button className="icon-btn badge-dot" data-count={unreadAlerts} title="Alerts" aria-label={`Alerts, ${unreadAlerts} unread`} onClick={() => ui.setAlerts(!ui.alertsOpen)}>
          <Icon name="bell" />
        </button>
        <button className="icon-btn" title={settings.muted ? 'Unmute audio' : 'Mute audio'} aria-label={settings.muted ? 'Unmute' : 'Mute'} onClick={() => { settings.set({ muted: !settings.muted }); audio.unlock(); }}>
          <Icon name={settings.muted ? 'mute' : 'vol'} />
        </button>
        <button className="icon-btn" title="Save / load (Shift+S)" aria-label="Save or load" onClick={() => ui.setModal('save')}>
          <Icon name="save" />
        </button>
        <button className="icon-btn" title="Help & glossary (H)" aria-label="Help" onClick={() => ui.setModal('help')}>
          <Icon name="help" />
        </button>
        <button className="icon-btn" title="Menu (Esc)" aria-label="Pause menu" onClick={() => ui.setModal('pause')}>
          <Icon name="menu" />
        </button>
      </div>
    </header>
  );
}

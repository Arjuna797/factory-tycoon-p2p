import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useGame } from '@/state/gameStore';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';
import { eventBus } from '@/state/eventBus';
import { audio, captions, type Sfx } from '@/audio/audio';
import { writeSlot } from '@/persistence/storage';
import { captureThumbnail } from '@/scene/capture';
import { zones } from '@/scene/layout';
import { gameConfig } from '@/config/gameConfig';
import { TopBar } from '@/ui/TopBar';
import { CommandField, focusCommandField } from '@/ui/CommandField';
import { EasyAccessMenu } from '@/ui/EasyAccessMenu';
import { TransactionCard } from '@/ui/TransactionCard';
import { MentorPanel } from '@/ui/MentorPanel';
import { StatusBar } from '@/ui/StatusBar';
import { Toasts } from '@/ui/Toasts';
import { AlertsPopover, InboxPopover } from '@/ui/Popovers';
import { Tutorial } from '@/ui/Tutorial';
import { Scorecard } from '@/ui/modals/Misc';
import { quickLoad, quickSave } from '@/ui/modals/SaveLoad';
import { screens } from '@/ui/transactions';
import { DocumentFlowView } from '@/ui/views/DocumentFlow';
import { DataModelView } from '@/ui/views/DataModel';
import { TAccountsView } from '@/ui/views/TAccounts';
import { KpiDashboard } from '@/ui/views/KpiDashboard';
import { WorldMapView } from '@/ui/views/WorldMap';
import { Icon } from '@/ui/common/Icon';

const speeds = gameConfig.speeds;

function useClock() {
  const tick = useGame((s) => s.tick);
  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      const ui = useUi.getState();
      const busy = !!(ui.tx || ui.view || ui.modal || ui.scorecard) && useSettings.getState().pauseInTransactions;
      if (busy || ui.cinematic || ui.tutorialStep !== null || document.hidden) return;
      tick(dt);
    }, 250);
    return () => clearInterval(id);
  }, [tick]);
}

function useKeyboard() {
  const lastSpeed = useRef<0 | 1 | 5 | 20>(1);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const ui = useUi.getState();
      const game = useGame.getState();
      const g = game.game;
      if (!g) return;
      const k = e.key;
      if (k === 'Escape') {
        if (ui.tutorialStep !== null) return;
        if (ui.alertsOpen || ui.inboxOpen) ui.setAlerts(false);
        else if (!ui.tx && !ui.view && !ui.modal) ui.setModal('pause');
        return;
      }
      if (ui.tx || ui.modal || ui.view) return;
      if (e.shiftKey && k.toLowerCase() === 's') { e.preventDefault(); quickSave(); return; }
      if (e.shiftKey && k.toLowerCase() === 'l') { e.preventDefault(); quickLoad(); return; }
      if (k === 't' || k === 'T') { e.preventDefault(); focusCommandField(); return; }
      const zone = zones.find((z) => z.hotkey === k);
      if (zone) { ui.flyTo(zone.id); return; }
      if (k === ' ') {
        e.preventDefault();
        if (g.speed === 0) game.dispatch({ type: 'SET_SPEED', speed: lastSpeed.current || 1 });
        else { lastSpeed.current = g.speed; game.dispatch({ type: 'SET_SPEED', speed: 0 }); }
        return;
      }
      if (k === ']' || k === '[') {
        const i = speeds.indexOf(g.speed);
        const n = speeds[Math.max(0, Math.min(speeds.length - 1, i + (k === ']' ? 1 : -1)))];
        game.dispatch({ type: 'SET_SPEED', speed: n });
        return;
      }
      if (k === 'n' || k === 'N') { game.skipToNextEvent(); return; }
      if (k === 'h' || k === 'H') { ui.setModal('help'); return; }
      if (k === 'k' || k === 'K') { ui.openView('kpi'); return; }
      if (k === 'd' || k === 'D') { ui.openView('docflow'); return; }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function useReactions(setCaption: (s: string) => void) {
  useEffect(() => {
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    const autosave = () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const g = useGame.getState().game;
        if (g) writeSlot('auto', g, captureThumbnail()).catch(() => undefined);
      }, 800);
    };
    const play = (s: Sfx) => {
      audio.play(s);
      if (useSettings.getState().captions && captions[s] && !useSettings.getState().muted) setCaption(captions[s]);
    };
    const off = eventBus.on((e) => {
      const ui = useUi.getState();
      switch (e.type) {
        case 'AlertRaised':
          ui.pushToast({ severity: e.severity, title: e.title, body: e.body, tcode: e.tcode });
          if (e.severity === 'critical') play('alarm');
          else if (e.severity === 'warning') play('warning');
          break;
        case 'StepCompleted':
          ui.setStatus({ severity: 'success', text: `Objective complete: ${e.title}` });
          play('success');
          autosave();
          break;
        case 'ChapterCompleted':
          setTimeout(() => ui.setScorecard(e.score), e.chapter === 7 ? 7000 : 600);
          autosave();
          break;
        case 'CycleComplete':
          ui.closeTx();
          ui.setCinematic('cycle');
          break;
        case 'ReorderAlarm':
          if (e.on) play('alarm');
          break;
        case 'TruckArrived':
          play('reverse');
          break;
        case 'PaymentPosted':
          play('payment');
          break;
        case 'DocumentCreated':
          audio.play('whoosh');
          break;
        case 'LineStatus':
          if (e.stopped) play('alarm');
          break;
      }
    });
    const interval = setInterval(autosave, gameConfig.autosaveRealSeconds * 1000);
    return () => {
      off();
      clearInterval(interval);
      clearTimeout(saveTimer);
    };
  }, [setCaption]);
}

function TxHost() {
  const tx = useUi((s) => s.tx);
  if (!tx) return null;
  const Screen = screens[tx.tcode];
  return Screen ? <Screen key={tx.tcode + JSON.stringify(tx.params ?? {})} params={tx.params} /> : null;
}

function ViewHost() {
  const view = useUi((s) => s.view);
  if (view === 'docflow') return <DocumentFlowView />;
  if (view === 'datamodel') return <DataModelView />;
  if (view === 'se16n') {
    const S = screens.SE16N;
    return <S />;
  }
  if (view === 'taccounts') return <TAccountsView />;
  if (view === 'kpi') return <KpiDashboard />;
  if (view === 'map') return <WorldMapView />;
  return null;
}

export function Game() {
  const [caption, setCaption] = useState('');
  useClock();
  useKeyboard();
  useReactions(setCaption);
  useEffect(() => {
    if (!caption) return;
    const t = setTimeout(() => setCaption(''), 2600);
    return () => clearTimeout(t);
  }, [caption]);
  const ui = useUi();
  const hasGame = useGame((s) => !!s.game);
  if (!hasGame) return null;
  return (
    <>
      <div className="hud">
        <TopBar />
        <aside className={`left-panel ${ui.leftOpen ? '' : 'closed'}`} aria-label="Navigation">
          {ui.leftOpen ? (
            <>
              <div className="glass panel-section">
                <div className="panel-title">Command <span className="spacer" /><button className="icon-btn" style={{ width: 24, height: 24 }} onClick={ui.toggleLeft} aria-label="Collapse left panel"><Icon name="left" size={14} /></button></div>
                <CommandField />
              </div>
              <div className="glass panel-section" data-tour="zones">
                <div className="panel-title">Zones</div>
                <div className="zone-list">
                  {zones.filter((z) => z.hotkey).map((z) => (
                    <button key={z.id} className="zone-btn" onClick={() => ui.flyTo(z.id)} title={z.blurb}>
                      <span className="kbd">{z.hotkey}</span>
                      {z.short}
                    </button>
                  ))}
                </div>
              </div>
              <div className="glass panel-section" style={{ flex: 1, minHeight: 0 }}>
                <div className="panel-title">SAP Easy Access</div>
                <div className="scroll"><EasyAccessMenu /></div>
              </div>
            </>
          ) : (
            <button className="glass icon-btn" style={{ width: 44, height: 44 }} onClick={ui.toggleLeft} aria-label="Open navigation panel"><Icon name="right" /></button>
          )}
        </aside>
        <div style={{ gridArea: 'center', pointerEvents: 'none' }} />
        <aside className={`right-panel ${ui.rightOpen ? '' : 'closed'}`} aria-label="Objectives and transaction card">
          {ui.rightOpen ? (
            <>
              <div className="glass" style={{ flex: '0 1 auto', overflow: 'auto', maxHeight: '48%', position: 'relative' }}>
                <MentorPanel />
              </div>
              <div className="glass scroll" style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <button className="icon-btn" style={{ position: 'absolute', right: 6, top: 6, width: 24, height: 24, zIndex: 2 }} onClick={ui.toggleRight} aria-label="Collapse right panel"><Icon name="right" size={14} /></button>
                <TransactionCard />
              </div>
            </>
          ) : (
            <button className="glass icon-btn" style={{ width: 44, height: 44 }} onClick={ui.toggleRight} aria-label="Open objectives panel"><Icon name="left" /></button>
          )}
        </aside>
        <StatusBar />
      </div>
      <Toasts />
      {ui.alertsOpen && <AlertsPopover />}
      {ui.inboxOpen && <InboxPopover />}
      <AnimatePresence>
        <TxHost key="tx" />
      </AnimatePresence>
      <ViewHost />
      <Scorecard />
      <Tutorial />
      {caption && <div role="status" style={{ position: 'fixed', bottom: 48, left: '50%', transform: 'translateX(-50%)', zIndex: 44, padding: '6px 12px', borderRadius: 8, background: 'rgba(0,0,0,0.75)', fontSize: 13 }}>{caption}</div>}
    </>
  );
}

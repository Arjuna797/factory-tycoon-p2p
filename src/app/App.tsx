import { Suspense, lazy, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';
import { useGame } from '@/state/gameStore';
import { audio } from '@/audio/audio';
import { Splash } from './screens/Splash';
import { MainMenu } from './screens/MainMenu';
import { Game } from './screens/Game';
import { SaveLoadModal } from '@/ui/modals/SaveLoad';
import { SettingsModal } from '@/ui/modals/Settings';
import { HelpModal } from '@/ui/modals/Help';
import { CreditsModal, PauseMenu, NewGameModal, QuizModal } from '@/ui/modals/Misc';
import { CinematicOverlay } from '@/ui/Cinematic';
import { StatusBarLite } from './StatusBarLite';

const SceneRoot = lazy(() => import('@/scene/SceneRoot'));

// Test hook: `?e2e` exposes the stores so end-to-end tests can inspect state.
if (typeof window !== 'undefined' && window.location.search.includes('e2e')) {
  (window as unknown as { __stores: unknown }).__stores = { useUi, useGame, useSettings };
}

function Modals() {
  const modal = useUi((s) => s.modal);
  const hasGame = useGame((s) => !!s.game);
  return (
    <AnimatePresence>
      {modal === 'save' && <SaveLoadModal key="s" mode="save" />}
      {modal === 'load' && <SaveLoadModal key="l" mode="load" />}
      {modal === 'settings' && <SettingsModal key="st" />}
      {modal === 'help' && <HelpModal key="h" />}
      {modal === 'credits' && <CreditsModal key="c" />}
      {modal === 'pause' && <PauseMenu key="p" />}
      {modal === 'newgame' && <NewGameModal key="n" hasProgress={hasGame} />}
      {modal === 'quiz' && <QuizModal key="q" />}
    </AnimatePresence>
  );
}

export default function App() {
  const screen = useUi((s) => s.screen);
  const s = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--text-scale', String(s.textScale));
    root.dataset.reducedMotion = String(s.reducedMotion);
    audio.setVolume(s.volume, s.muted);
  }, [s.textScale, s.reducedMotion, s.volume, s.muted]);
  return (
    <>
      <div className="scene-layer" aria-hidden={screen !== 'game'}>
        <Suspense fallback={null}>
          <SceneRoot />
        </Suspense>
      </div>
      <div className="scene-vignette" />
      <AnimatePresence>{screen === 'splash' && <Splash key="splash" />}</AnimatePresence>
      {screen === 'menu' && <MainMenu />}
      {screen === 'menu' && <StatusBarLite />}
      {screen === 'game' && <Game />}
      <Modals />
      <CinematicOverlay />
    </>
  );
}

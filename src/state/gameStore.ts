import { create } from 'zustand';
import type { GameState } from '@/domain/documents/types';
import type { Command } from '@/domain/engine/commands';
import { execute, minutesToNextEvent, type CommandResult } from '@/domain/engine/p2pEngine';
import { gameConfig } from '@/config/gameConfig';
import { eventBus } from './eventBus';
import { useUi } from './uiStore';

interface GameStore {
  game: GameState | null;
  dispatch: (cmd: Command) => CommandResult | null;
  start: (state: GameState) => void;
  quit: () => void;
  tick: (realSeconds: number) => void;
  skipToNextEvent: () => void;
}

/** Thin adapter between React and the pure domain engine. */
export const useGame = create<GameStore>()((set, get) => ({
  game: null,
  dispatch: (cmd) => {
    const game = get().game;
    if (!game) return null;
    const res = execute(game, cmd);
    set({ game: res.state });
    if (res.events.length) eventBus.emit(res.events);
    if (cmd.type !== 'ADVANCE' && cmd.type !== 'MARK_READ' && cmd.type !== 'VIEW' && res.message.text) useUi.getState().setStatus(res.message);
    return res;
  },
  start: (state) => set({ game: state }),
  quit: () => set({ game: null }),
  tick: (realSeconds) => {
    const g = get().game;
    if (!g || g.speed === 0) return;
    const minutes = realSeconds * gameConfig.gameMinutesPerSecondAt1x * g.speed;
    get().dispatch({ type: 'ADVANCE', minutes, realSeconds });
  },
  skipToNextEvent: () => {
    const g = get().game;
    if (!g) return;
    const m = minutesToNextEvent(g);
    if (m == null) {
      useUi.getState().setStatus({ severity: 'info', text: 'Nothing scheduled — time advanced by one game day.' });
      get().dispatch({ type: 'ADVANCE', minutes: 1440 });
      return;
    }
    get().dispatch({ type: 'ADVANCE', minutes: m });
  },
}));

import { useGame } from '@/state/gameStore';
import type { GameState } from '@/domain/documents/types';

/** Select from the running game (throws if no game — only used inside the game screen). */
export function useG<T>(sel: (g: GameState) => T): T {
  return useGame((s) => sel(s.game as GameState));
}

export const useDispatch = () => useGame((s) => s.dispatch);

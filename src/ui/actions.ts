import { findTransaction } from '@/domain/transactions/registry';
import { isUnlocked } from '@/domain/transactions/unlocks';
import { useGame } from '@/state/gameStore';
import { useUi } from '@/state/uiStore';
import { audio } from '@/audio/audio';

const displayTcodes = new Set(['MM03', 'BP', 'ME13', 'ME03', 'MMBE', 'MD04', 'ME23N', 'ME2M', 'FBL1N', 'ME61']);

/** Opens a T-code from the command field, menu, card chips or a 3D hotspot. Returns false if locked/unknown. */
export function openTransaction(raw: string, params?: Record<string, string>): boolean {
  const ui = useUi.getState();
  const game = useGame.getState().game;
  const def = findTransaction(raw);
  if (!def) {
    ui.setStatus({ severity: 'error', text: `Transaction ${raw.toUpperCase()} does not exist (or is not part of this simulation). Try F4 suggestions.` });
    audio.play('warning');
    return false;
  }
  if (game && !isUnlocked(def.tcode, game.mode, game.story.chapter)) {
    ui.setStatus({ severity: 'warning', text: `${def.tcode} unlocks in Chapter ${def.unlockChapter}${def.unlockChapter > 10 ? ' (Free Play)' : ''}.` });
    ui.setCard(def.tcode);
    audio.play('warning');
    return false;
  }
  audio.play('click');
  ui.openTx(def.tcode, params);
  ui.flyTo(def.zone);
  if (displayTcodes.has(def.tcode)) useGame.getState().dispatch({ type: 'VIEW', tcode: def.tcode });
  return true;
}

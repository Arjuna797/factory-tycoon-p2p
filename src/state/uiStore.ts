import { create } from 'zustand';
import type { ChapterScore, ZoneId } from '@/domain/documents/types';
import type { StatusMessage } from '@/domain/engine/events';

export type Screen = 'splash' | 'menu' | 'game';
export type View = 'docflow' | 'datamodel' | 'se16n' | 'taccounts' | 'kpi' | 'map' | null;
export type Modal = 'save' | 'load' | 'settings' | 'glossary' | 'help' | 'credits' | 'pause' | 'newgame' | 'quiz' | null;

export interface Toast {
  id: number;
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  body: string;
  tcode?: string;
}

interface UiStore {
  screen: Screen;
  tx: { tcode: string; params?: Record<string, string> } | null;
  view: View;
  viewParam: string | null;
  modal: Modal;
  leftOpen: boolean;
  rightOpen: boolean;
  focusZone: ZoneId | null;
  focusNonce: number;
  toasts: Toast[];
  tutorialStep: number | null;
  recent: string[];
  favourites: string[];
  scorecard: ChapterScore | null;
  cinematic: 'intro' | 'cycle' | null;
  status: StatusMessage | null;
  inboxOpen: boolean;
  alertsOpen: boolean;
  cardTcode: string | null;
  quizChapter: number | null;
  setScreen: (s: Screen) => void;
  openTx: (tcode: string, params?: Record<string, string>) => void;
  closeTx: () => void;
  openView: (v: View, param?: string | null) => void;
  setModal: (m: Modal) => void;
  toggleLeft: () => void;
  toggleRight: () => void;
  flyTo: (z: ZoneId | null) => void;
  pushToast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  setTutorial: (n: number | null) => void;
  toggleFavourite: (t: string) => void;
  setScorecard: (s: ChapterScore | null) => void;
  setCinematic: (c: UiStore['cinematic']) => void;
  setStatus: (s: StatusMessage | null) => void;
  setInbox: (b: boolean) => void;
  setAlerts: (b: boolean) => void;
  setCard: (t: string | null) => void;
  setQuiz: (c: number | null) => void;
}

let toastId = 1;
const loadList = (k: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? '[]') as string[];
  } catch {
    return [];
  }
};

export const useUi = create<UiStore>()((set, get) => ({
  screen: 'splash',
  tx: null,
  view: null,
  viewParam: null,
  modal: null,
  leftOpen: true,
  rightOpen: true,
  focusZone: null,
  focusNonce: 0,
  toasts: [],
  tutorialStep: null,
  recent: typeof localStorage !== 'undefined' ? loadList('ftp2p-recent') : [],
  favourites: typeof localStorage !== 'undefined' ? loadList('ftp2p-fav') : ['MIGO', 'ME21N', 'MIRO', 'F110'],
  scorecard: null,
  cinematic: null,
  status: null,
  inboxOpen: false,
  alertsOpen: false,
  cardTcode: null,
  quizChapter: null,
  setScreen: (screen) => set({ screen }),
  openTx: (tcode, params) => {
    const recent = [tcode, ...get().recent.filter((t) => t !== tcode)].slice(0, 8);
    try {
      localStorage.setItem('ftp2p-recent', JSON.stringify(recent));
    } catch {
      /* storage may be unavailable */
    }
    set({ tx: { tcode, params }, recent, cardTcode: tcode, view: null });
  },
  closeTx: () => set({ tx: null }),
  openView: (view, param = null) => set({ view, viewParam: param, tx: null }),
  setModal: (modal) => set({ modal }),
  toggleLeft: () => set((s) => ({ leftOpen: !s.leftOpen })),
  toggleRight: () => set((s) => ({ rightOpen: !s.rightOpen })),
  flyTo: (focusZone) => set((s) => ({ focusZone, focusNonce: s.focusNonce + 1 })),
  pushToast: (t) => {
    const id = toastId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    setTimeout(() => get().dismissToast(id), t.severity === 'critical' ? 9000 : 6000);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
  setTutorial: (tutorialStep) => set({ tutorialStep }),
  toggleFavourite: (t) => {
    const fav = get().favourites.includes(t) ? get().favourites.filter((x) => x !== t) : [...get().favourites, t];
    try {
      localStorage.setItem('ftp2p-fav', JSON.stringify(fav));
    } catch {
      /* ignore */
    }
    set({ favourites: fav });
  },
  setScorecard: (scorecard) => set({ scorecard }),
  setCinematic: (cinematic) => set({ cinematic }),
  setStatus: (status) => set({ status }),
  setInbox: (inboxOpen) => set({ inboxOpen, alertsOpen: false }),
  setAlerts: (alertsOpen) => set({ alertsOpen, inboxOpen: false }),
  setCard: (cardTcode) => set({ cardTcode }),
  setQuiz: (quizChapter) => set({ quizChapter, modal: quizChapter ? 'quiz' : null }),
}));

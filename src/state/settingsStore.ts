import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export interface Settings {
  quality: Quality;
  autoQuality: boolean;
  volume: number;
  muted: boolean;
  reducedMotion: boolean;
  textScale: number;
  wording: 'simple' | 'sap';
  pauseInTransactions: boolean;
  hints: boolean;
  captions: boolean;
  experience: 'new' | 'expert' | null;
  tutorialDone: boolean;
  skipIntro: boolean;
}

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
}

const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const isSmall = typeof window !== 'undefined' && window.innerWidth < 900;

/** Settings are stored separately from game saves (localStorage). */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      quality: isSmall ? 'low' : 'high',
      autoQuality: true,
      volume: 0.6,
      muted: true,
      reducedMotion: !!prefersReducedMotion,
      textScale: 1,
      wording: 'simple',
      pauseInTransactions: true,
      hints: true,
      captions: true,
      experience: null,
      tutorialDone: false,
      skipIntro: false,
      set: (patch) => set(patch),
    }),
    { name: 'ftp2p-settings', version: 1 },
  ),
);

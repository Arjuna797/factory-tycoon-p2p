/** Chapter in which each T-code unlocks in Story mode. 11 = Free Play only. */
export const unlockChapter: Record<string, number> = {
  MM03: 1, BP: 1, ME13: 1, ME03: 1, ME01: 1, MMBE: 1, SE16N: 1, MB52: 1,
  MB51: 2, MD04: 2, ME51N: 2, ME54N: 2, ME5A: 2,
  ME41: 3, ME47: 3, ME49: 3,
  ME21N: 4, ME29N: 4, ME9F: 4, ME23N: 4, ME2M: 4, ME2N: 4, ME80FN: 4,
  MIGO: 5, QA32: 5, QA11: 5,
  MIRO: 6, MRBR: 6, MR11: 6, FBL1N: 6,
  F110: 7, 'F-53': 7,
  ME31L: 8, ME38: 8, MRRL: 8,
  ME2O: 9,
  ML81N: 10, ME61: 10,
  MD01N: 11,
};

export function isUnlocked(tcode: string, mode: 'story' | 'free' | 'practice', chapter: number): boolean {
  if (mode !== 'story') return true;
  return (unlockChapter[tcode] ?? 1) <= chapter;
}

import { SAVE_VERSION } from '@/domain/engine/newGame';

type Json = Record<string, unknown>;

/**
 * Save-file migrations. Each entry upgrades a save from version N to N+1.
 * v1 (pre-release) lacked price factors, defect planting, downtime accrual and the story score snapshot.
 */
const migrations: Record<number, (s: Json) => Json> = {
  1: (s) => {
    const story = (s.story ?? {}) as Json;
    const score = (s.score ?? { sequenceViolations: 0, errors: 0, downtimeHours: 0, latePayments: 0, discountsCaptured: 0, discountsMissed: 0, rejectedHandled: 0, hintsUsed: 0 }) as Json;
    return {
      ...s,
      saveVersion: 2,
      priceFactor: s.priceFactor ?? {},
      nextLotDefects: s.nextLotDefects ?? 0,
      pendingDowntimeInr: s.pendingDowntimeInr ?? 0,
      score,
      story: { cycleComplete: false, bestQuoteChosen: false, chapterStartedAt: 0, scores: [], snapshot: { ...score }, ...story },
    };
  },
};

export function migrateState(raw: Json): Json {
  let s = raw;
  let v = Number(s.saveVersion ?? 1);
  if (v > SAVE_VERSION) throw new Error(`This save was made by a newer version of the game (v${v}).`);
  while (v < SAVE_VERSION) {
    const m = migrations[v];
    if (!m) throw new Error(`No migration from save version ${v}.`);
    s = m(s);
    v = Number(s.saveVersion);
  }
  return s;
}

import type { Difficulty, GameMode, GameState, VendorStats } from '../documents/types';
import { seedMaterials, openingStock } from '../masterData/materials';
import { seedVendors } from '../masterData/vendors';
import { seedInfoRecords } from '../masterData/infoRecords';
import { seedSourceList } from '../masterData/sourceList';
import { gameConfig } from '@/config/gameConfig';
import { prices } from '@/config/prices';
import { initialCounters } from './numberRange';
import { round2 } from './money';

export const SAVE_VERSION = 2;

const history: Record<string, Partial<VendorStats>> = {
  'V-100001': { deliveries: 6, onTime: 5, lotsInspected: 6, qtyAccepted: 595_000, qtyRejected: 5_000, priceVariances: 1, quotesOnTime: 4, serviceScore: 88 },
  'V-100002': { deliveries: 3, onTime: 2, lotsInspected: 3, qtyAccepted: 240_000, qtyRejected: 24_000, priceVariances: 2, quotesOnTime: 2, serviceScore: 74 },
  'V-100003': { deliveries: 120, onTime: 114, serviceScore: 90 },
};

const emptyScore = () => ({ sequenceViolations: 0, errors: 0, downtimeHours: 0, latePayments: 0, discountsCaptured: 0, discountsMissed: 0, rejectedHandled: 0, hintsUsed: 0 });

export function createNewGame(opts: { seed?: number; mode?: GameMode; difficulty?: Difficulty } = {}): GameState {
  const mode = opts.mode ?? 'story';
  const seed = (opts.seed ?? 20261201) | 0;
  const vendorStats: Record<string, VendorStats> = {};
  for (const v of seedVendors) {
    vendorStats[v.id] = { deliveries: 10, onTime: 9, lotsInspected: 0, qtyAccepted: 0, qtyRejected: 0, priceVariances: 0, quotesOnTime: 0, serviceScore: 85, ...history[v.id] };
  }
  const materials = structuredClone(seedMaterials);
  return {
    saveVersion: SAVE_VERSION,
    seed,
    rngState: seed,
    mode,
    difficulty: opts.difficulty ?? 'professional',
    now: 8 * 60,
    speed: mode === 'practice' ? 0 : 1,
    cashInr: gameConfig.startCashInr,
    usdInr: prices.usdInr,
    counters: { ...initialCounters(), ALERT: 1, MSG: 1, SHP: 1, EVT: 1 },
    materials,
    vendors: structuredClone(seedVendors),
    infoRecords: structuredClone(seedInfoRecords),
    sourceList: structuredClone(seedSourceList),
    stock: openingStock.map((s) => ({ ...s })),
    valuation: materials
      .filter((m) => m.type === 'ROH' || m.type === 'HALB')
      .map((m) => {
        const qty = openingStock.filter((s) => s.material === m.id).reduce((a, s) => a + s.qty, 0);
        return { material: m.id, qty, valueInr: round2(qty * m.standardPriceInr) };
      }),
    prs: [],
    rfqs: [],
    pos: [],
    scheduleLines: [],
    shipments: [],
    matDocs: [],
    inspLots: [],
    invoices: [],
    ses: [],
    openItems: [],
    payments: [],
    fiDocs: [],
    alerts: [],
    inbox: [
      {
        id: 'MSG0000', at: 0, from: 'Ananya Rao, Head of Procurement', subject: 'Welcome to Plant 1000',
        body: mode === 'story'
          ? 'Welcome aboard. You now own procurement for our Pune EV plant. Start with Chapter 1 — open the T-codes in the objectives panel to learn our master data. Type a T-code in the command field (top-left) and press Enter.'
          : mode === 'free'
            ? 'Free Play: every T-code is unlocked and random market events are active. Keep the line running, pay on time and protect cash.'
            : 'Practice Lab: sample documents have been prepared so you can open any T-code and try it. Nothing here affects your story progress.',
        kind: 'info', read: false,
      },
    ],
    vendorStats,
    production: { running: mode !== 'story', lineStopped: false, stopReason: '', downtimeMinutes: 0, packsBuilt: 0, packWip: 0, scootersBuilt: 0, scootersShipped: 0, lastHourProcessed: 0, minutesRunning: 0 },
    events: [],
    story: { completed: [], chapter: mode === 'story' ? 1 : 11, scores: [], cycleComplete: false, snapshot: emptyScore(), chapterStartedAt: 0, bestQuoteChosen: false },
    score: emptyScore(),
    playtimeSec: 0,
    reorderAlarm: false,
    priceFactor: {},
    nextLotDefects: 0,
    pendingDowntimeInr: 0,
  };
}

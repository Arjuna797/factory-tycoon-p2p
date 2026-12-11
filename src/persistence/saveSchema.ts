import { z } from 'zod';
import type { GameState } from '@/domain/documents/types';

/** Meta shown on save-slot cards. */
export const saveMetaSchema = z.object({
  slot: z.string(),
  name: z.string(),
  savedAt: z.number(),
  chapter: z.number(),
  gameDate: z.string(),
  cashInr: z.number(),
  playtimeSec: z.number(),
  mode: z.enum(['story', 'free', 'practice']),
  thumbnail: z.string().optional(),
});
export type SaveMeta = z.infer<typeof saveMetaSchema>;

const arr = z.array(z.looseObject({}));

/** Structural validation of the game state — every top-level field and its type. */
export const gameStateSchema = z.looseObject({
  saveVersion: z.number().int().positive(),
  seed: z.number(),
  rngState: z.number(),
  mode: z.enum(['story', 'free', 'practice']),
  difficulty: z.enum(['learner', 'professional', 'auditor']),
  now: z.number().nonnegative(),
  speed: z.union([z.literal(0), z.literal(1), z.literal(5), z.literal(20)]),
  cashInr: z.number(),
  usdInr: z.number().positive(),
  counters: z.record(z.string(), z.number()),
  materials: z.array(z.looseObject({ id: z.string(), description: z.string(), type: z.string() })).min(1),
  vendors: z.array(z.looseObject({ id: z.string(), name: z.string(), currency: z.enum(['INR', 'USD']) })).min(1),
  infoRecords: arr,
  sourceList: arr,
  stock: z.array(z.looseObject({ material: z.string(), sloc: z.string(), batch: z.string(), type: z.enum(['UNR', 'QI', 'BLK']), qty: z.number() })),
  valuation: z.array(z.looseObject({ material: z.string(), qty: z.number(), valueInr: z.number() })),
  prs: z.array(z.looseObject({ number: z.string(), material: z.string(), qty: z.number() })),
  rfqs: arr,
  pos: z.array(z.looseObject({ number: z.string(), vendor: z.string(), items: z.array(z.looseObject({ item: z.number(), material: z.string(), qty: z.number() })) })),
  scheduleLines: arr,
  shipments: arr,
  matDocs: z.array(z.looseObject({ number: z.string(), items: arr })),
  inspLots: arr,
  invoices: arr,
  ses: arr,
  openItems: arr,
  payments: arr,
  fiDocs: z.array(z.looseObject({ number: z.string(), lines: z.array(z.looseObject({ account: z.string(), dc: z.enum(['D', 'C']), amountInr: z.number() })) })),
  alerts: arr,
  inbox: arr,
  vendorStats: z.record(z.string(), z.looseObject({})),
  production: z.looseObject({ running: z.boolean(), scootersBuilt: z.number() }),
  events: arr,
  story: z.looseObject({ completed: z.array(z.string()), chapter: z.number(), scores: arr }),
  score: z.looseObject({}),
  playtimeSec: z.number(),
  reorderAlarm: z.boolean(),
  priceFactor: z.record(z.string(), z.number()),
  nextLotDefects: z.number(),
  pendingDowntimeInr: z.number(),
});

export const saveFileSchema = z.object({
  format: z.literal('factory-tycoon-p2p-save'),
  saveVersion: z.number().int().positive(),
  meta: saveMetaSchema,
  state: gameStateSchema,
});

export interface SaveFile {
  format: 'factory-tycoon-p2p-save';
  saveVersion: number;
  meta: SaveMeta;
  state: GameState;
}

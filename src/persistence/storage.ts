import { get, set, del, createStore, type UseStore } from 'idb-keyval';
import type { GameState } from '@/domain/documents/types';
import { SAVE_VERSION } from '@/domain/engine/newGame';
import { dateOf } from '@/domain/engine/simClock';
import { saveFileSchema, type SaveFile, type SaveMeta } from './saveSchema';
import { migrateState } from './migrations';

export const SLOTS = ['slot1', 'slot2', 'slot3', 'auto'] as const;
export type SlotId = (typeof SLOTS)[number];

let store: UseStore | undefined;
const db = () => (store ??= createStore('factory-tycoon-p2p', 'saves'));

export function buildSaveFile(state: GameState, slot: string, thumbnail?: string): SaveFile {
  const meta: SaveMeta = {
    slot,
    name: slot === 'auto' ? 'Autosave' : `Slot ${slot.replace('slot', '')}`,
    savedAt: Date.now(),
    chapter: state.story.chapter,
    gameDate: dateOf(state.now),
    cashInr: state.cashInr,
    playtimeSec: Math.round(state.playtimeSec),
    mode: state.mode,
    thumbnail,
  };
  return { format: 'factory-tycoon-p2p-save', saveVersion: SAVE_VERSION, meta, state };
}

/** Validates (zod) and migrates an unknown JSON value into a save file. Throws a readable error. */
export function parseSaveFile(raw: unknown): SaveFile {
  if (!raw || typeof raw !== 'object') throw new Error('Not a save file: expected a JSON object.');
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'factory-tycoon-p2p-save') throw new Error('Not a Factory Tycoon save file (missing format marker).');
  const state = migrateState((obj.state ?? {}) as Record<string, unknown>);
  const candidate = { ...obj, saveVersion: SAVE_VERSION, state };
  const res = saveFileSchema.safeParse(candidate);
  if (!res.success) {
    const issue = res.error.issues[0];
    throw new Error(`Save file is corrupted: ${issue.path.join('.') || '(root)'} — ${issue.message}`);
  }
  return candidate as unknown as SaveFile;
}

export async function writeSlot(slot: SlotId, state: GameState, thumbnail?: string): Promise<SaveMeta> {
  const file = buildSaveFile(state, slot, thumbnail);
  await set(slot, file, db());
  return file.meta;
}

export async function readSlot(slot: SlotId): Promise<SaveFile | undefined> {
  const raw = await get(slot, db());
  return raw ? parseSaveFile(raw) : undefined;
}

export async function readAllMeta(): Promise<Partial<Record<SlotId, SaveMeta>>> {
  const out: Partial<Record<SlotId, SaveMeta>> = {};
  for (const s of SLOTS) {
    try {
      const raw = (await get(s, db())) as SaveFile | undefined;
      if (raw?.meta) out[s] = raw.meta;
    } catch {
      // A broken slot is shown as empty.
    }
  }
  return out;
}

export async function deleteSlot(slot: SlotId): Promise<void> {
  await del(slot, db());
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify(buildSaveFile(state, 'export'), null, 0);
}

export function importSaveJson(text: string): SaveFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  return parseSaveFile(raw);
}

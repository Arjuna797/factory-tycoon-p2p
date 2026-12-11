import { describe, expect, it } from 'vitest';
import { createNewGame, SAVE_VERSION } from '@/domain/engine/newGame';
import { chapterScripts } from '@/domain/engine/storyPlaythrough';
import { execute } from '@/domain/engine/p2pEngine';
import { buildSaveFile, exportSaveJson, importSaveJson, parseSaveFile } from '@/persistence/storage';

describe('save / load', () => {
  it('round-trips a game through JSON export/import and replays identically', () => {
    let s = createNewGame({ seed: 99 });
    for (let c = 1; c <= 4; c++) s = chapterScripts[c](s);
    const loaded = importSaveJson(exportSaveJson(s)).state;
    expect(loaded).toEqual(s);
    // Deterministic: the same command on the original and the loaded state gives the same result.
    const a = execute(s, { type: 'ADVANCE', minutes: 3 * 1440 });
    const b = execute(loaded, { type: 'ADVANCE', minutes: 3 * 1440 });
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
  });

  it('builds slot metadata', () => {
    const file = buildSaveFile(createNewGame(), 'slot2');
    expect(file.meta.name).toBe('Slot 2');
    expect(file.meta.chapter).toBe(1);
    expect(file.saveVersion).toBe(SAVE_VERSION);
  });

  it('migrates a version-1 save', () => {
    const s = createNewGame({ seed: 5 }) as unknown as Record<string, unknown>;
    const v1: Record<string, unknown> = { ...s, saveVersion: 1 };
    delete v1.priceFactor;
    delete v1.nextLotDefects;
    delete v1.pendingDowntimeInr;
    const story = { ...(v1.story as Record<string, unknown>) };
    delete story.snapshot;
    delete story.bestQuoteChosen;
    v1.story = story;
    const file = parseSaveFile({ format: 'factory-tycoon-p2p-save', saveVersion: 1, meta: buildSaveFile(createNewGame(), 'slot1').meta, state: v1 });
    expect(file.state.saveVersion).toBe(SAVE_VERSION);
    expect(file.state.priceFactor).toEqual({});
    expect(file.state.story.snapshot).toBeDefined();
  });

  it('rejects corrupted files with a readable message', () => {
    expect(() => importSaveJson('{not json')).toThrow(/valid JSON/);
    expect(() => importSaveJson('{"hello":1}')).toThrow(/Not a Factory Tycoon save/);
    const bad = JSON.parse(exportSaveJson(createNewGame()));
    bad.state.stock[0].qty = 'lots';
    expect(() => parseSaveFile(bad)).toThrow(/corrupted: state\.stock\.0\.qty/);
  });
});

/** Seeded PRNG (mulberry32). The state lives in GameState.rngState so loads replay identically. */
export function mulberry32Step(state: number): { value: number; next: number } {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, next };
}

export interface RngHolder {
  rngState: number;
}

export function rand(holder: RngHolder): number {
  const { value, next } = mulberry32Step(holder.rngState);
  holder.rngState = next;
  return value;
}

export function randRange(holder: RngHolder, min: number, max: number): number {
  return min + (max - min) * rand(holder);
}

export function randInt(holder: RngHolder, min: number, maxInclusive: number): number {
  return Math.floor(randRange(holder, min, maxInclusive + 1));
}

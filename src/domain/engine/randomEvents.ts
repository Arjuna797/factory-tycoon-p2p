import type { Difficulty, ScheduledEvent } from '../documents/types';
import { rand, type RngHolder } from './rng';

const dailyChance: Record<Difficulty, number> = { learner: 0.04, professional: 0.08, auditor: 0.13 };

const kinds: ScheduledEvent['kind'][] = ['priceIncrease', 'portCongestion', 'fxMove', 'defectiveBatch', 'lateJit'];

/** Rolls the seeded RNG once per game day and returns the random events that fire today. */
export function rollDailyEvents(holder: RngHolder, difficulty: Difficulty): ScheduledEvent['kind'][] {
  const fired: ScheduledEvent['kind'][] = [];
  for (const k of kinds) if (rand(holder) < dailyChance[difficulty]) fired.push(k);
  return fired;
}

export const eventTexts: Record<ScheduledEvent['kind'], string> = {
  priceIncrease: 'Cell price increase — lithium carbonate surcharge applied by the supplier.',
  portCongestion: 'Port congestion at Nhava Sheva — vessel berthing delayed.',
  fxMove: 'USD/INR exchange rate moved.',
  defectiveBatch: 'Supplier reports a process deviation — the next cell lot may contain defective pallets.',
  lateJit: 'Traffic on the Pune–Nashik highway — tomorrow\'s JIT motor truck may be late.',
};

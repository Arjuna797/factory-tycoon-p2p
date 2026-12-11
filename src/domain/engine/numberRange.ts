import { numberRanges, numberRangeDigits, type NumberRangeKey } from '@/config/numberRanges';

export function formatDocNumber(key: NumberRangeKey, value: number): string {
  return String(value).padStart(numberRangeDigits[key], '0');
}

/** Returns the next number for a range and advances the counter (mutates the counters map). */
export function nextNumber(counters: Record<string, number>, key: NumberRangeKey): string {
  const current = counters[key] ?? numberRanges[key];
  counters[key] = current + 1;
  return formatDocNumber(key, current);
}

export function initialCounters(): Record<string, number> {
  return { ...numberRanges };
}

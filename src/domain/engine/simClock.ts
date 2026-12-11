import { gameConfig } from '@/config/gameConfig';

export const MIN_PER_HOUR = 60;
export const MIN_PER_DAY = 1440;

const startMs = Date.parse(`${gameConfig.startDate}T00:00:00Z`);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** ISO date (YYYY-MM-DD) for a game-minute timestamp. */
export function dateOf(now: number): string {
  return new Date(startMs + Math.floor(now / MIN_PER_DAY) * 86_400_000).toISOString().slice(0, 10);
}

export function dayIndexOf(date: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - startMs) / 86_400_000);
}

export function minutesAtDate(date: string, hour = 0): number {
  return dayIndexOf(date) * MIN_PER_DAY + hour * MIN_PER_HOUR;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return dayIndexOf(to) - dayIndexOf(from);
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
}

export function formatGameTime(now: number): string {
  const minutes = Math.floor(now % MIN_PER_DAY);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatGameDateTime(now: number): string {
  return `${formatDate(dateOf(now))}, ${formatGameTime(now)}`;
}

export function yearOf(now: number): number {
  return Number(dateOf(now).slice(0, 4));
}

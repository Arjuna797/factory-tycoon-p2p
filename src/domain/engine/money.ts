import { locale } from '@/config/gameConfig';

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function formatInr(n: number, opts: { compact?: boolean; decimals?: number } = {}): string {
  if (opts.compact) {
    const abs = Math.abs(n);
    if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  }
  return `₹${n.toLocaleString(locale, { minimumFractionDigits: opts.decimals ?? 0, maximumFractionDigits: opts.decimals ?? 0 })}`;
}

export function formatAmount(n: number, currency: 'INR' | 'USD', decimals = 2): string {
  const s = n.toLocaleString(currency === 'INR' ? locale : 'en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return currency === 'INR' ? `₹${s}` : `USD ${s}`;
}

export function formatQty(n: number): string {
  return n.toLocaleString(locale);
}

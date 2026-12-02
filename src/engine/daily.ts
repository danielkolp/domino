/** DOMINO #001 is 1 December 2026. */
const EPOCH = Date.UTC(2026, 11, 1);

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dailyNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.max(1, Math.floor((Date.UTC(y, m - 1, d) - EPOCH) / 86_400_000) + 1);
}

export const dailySeed = (dateKey: string) => `DAILY-${dateKey}`;

export const pad3 = (n: number) => String(n).padStart(3, '0');

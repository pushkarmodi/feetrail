import type { Currency, LineKind } from './types.js';

const SYM: Record<string, Currency> = { '£': 'GBP', '$': 'USD', '€': 'EUR' };

export function parseMoney(text: string): { amount: number; currency: Currency } | null {
  const m = text.match(/([£$€])\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/);
  if (!m) return null;
  return { amount: parseFloat(m[2].replace(/,/g, '')), currency: SYM[m[1]] };
}

export function classifyLabel(label: string): LineKind {
  const l = label.toLowerCase();
  if (/\btotal\b/.test(l)) return 'total';
  if (/ship|deliver/.test(l)) return 'shipping';
  if (/\btax|vat/.test(l)) return 'tax';
  if (/discount|promo/.test(l)) return 'discount';
  if (/warranty|insurance|protection|gift|add-?on|support/.test(l)) return 'addon';
  if (/fee|charge/.test(l)) return 'fee';
  return 'item';
}

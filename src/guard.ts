import config from '../config.json' with { type: 'json' };

const BLOCK = new RegExp(`\\b(${config.blockedClickPattern})\\b`, 'i');

/** Code-level stop-before-payment rule: true when a click target must never be clicked. */
export function isBlockedClick(text: string): boolean {
  return BLOCK.test(text.trim());
}

export class PaymentBlockedError extends Error {}

export function assertClickAllowed(text: string): void {
  if (isBlockedClick(text)) throw new PaymentBlockedError(`Blocked click on payment-like element: "${text}"`);
}

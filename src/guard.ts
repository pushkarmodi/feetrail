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

const REAL_CARD = /\d(?:[ -]?\d){12,}/;

/** Only clearly fake test data may be typed into forms. */
export function assertFakeData(value: string): void {
  const v = value.trim();
  if (REAL_CARD.test(v) && !/^4242[ -]?4242[ -]?4242[ -]?4242$/.test(v)) {
    throw new PaymentBlockedError('Blocked: long digit sequences (card-like numbers) may not be typed');
  }
  if (v.includes('@') && !/@example\.(com|org|net)$/i.test(v)) {
    throw new PaymentBlockedError('Blocked: emails must use an example.com test address');
  }
}

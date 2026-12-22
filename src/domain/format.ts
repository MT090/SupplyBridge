
import { CURRENCY_CODE, MINOR_UNITS_PER_BIRR } from './money';

export const number = new Intl.NumberFormat('en-US');
const preciseEtb = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY_CODE, currencyDisplay: 'code' });
const wholeEtb = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY_CODE, currencyDisplay: 'code', maximumFractionDigits: 0 });
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function etb(minor: number | bigint, compact = false) {
  const amount = BigInt(minor);
  const divisor = BigInt(MINOR_UNITS_PER_BIRR);
  const birr = amount / divisor;
  const santim = amount % divisor;
  if (compact && santim === 0n) return wholeEtb.format(birr);
  const fraction = santim.toString().padStart(2, '0');
  return preciseEtb.formatToParts(birr).map(part => part.type === 'fraction' ? fraction : part.value).join('');
}

export const dateLabel = (value: string) => shortDate.format(new Date(value));

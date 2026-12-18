import type { Process, Species } from './types';

const regionNames = new Intl.DisplayNames(['da'], { type: 'region' });

export const countryName = (code: string) => {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
};

export const flag = (code: string) =>
  /^[A-Z]{2}$/.test(code)
    ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
    : '';

export const PROCESS: Record<Process, string> = {
  washed: 'Vasket',
  natural: 'Natural',
  honey: 'Honey',
  anaerobic: 'Anaerob',
  other: 'Andet',
};

export const SPECIES: Record<Species, string> = { arabica: 'Arabica', robusta: 'Robusta' };

export const kg = (v: number) =>
  `${v.toLocaleString('da-DK', { maximumFractionDigits: 2 })} kg`;

export function moneyFormatter(currency: string, rates: Record<string, number>) {
  const fmt = new Intl.NumberFormat('da-DK', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'EUR' || currency === 'GBP' ? 2 : 0,
  });
  const rate = rates[currency] ?? 1;
  return (dkk: number) => fmt.format(dkk / rate);
}

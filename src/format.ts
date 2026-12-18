import { LOCALE, type Lang } from './i18n';

const regionNames: Partial<Record<Lang, Intl.DisplayNames>> = {};

export const countryName = (code: string, lang: Lang = 'da') => {
  try {
    regionNames[lang] ??= new Intl.DisplayNames([lang], { type: 'region' });
    return regionNames[lang]!.of(code) ?? code;
  } catch {
    return code;
  }
};

export const flag = (code: string) =>
  /^[A-Z]{2}$/.test(code)
    ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
    : '';

export const PROCESSES = ['washed', 'natural', 'honey', 'anaerobic', 'other'] as const;
export const SPECIES = { arabica: 'Arabica', robusta: 'Robusta' } as const;

export const kg = (v: number, lang: Lang = 'da') =>
  `${v.toLocaleString(LOCALE[lang], { maximumFractionDigits: 2 })} kg`;

const decimals = (currency: string) => (currency === 'DKK' || currency === 'SEK' || currency === 'NOK' ? 0 : 2);

/** Formats an amount given in DKK in the chosen display currency. */
export function moneyFormatter(currency: string, rates: Record<string, number>, lang: Lang = 'da') {
  const fmt = new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency, maximumFractionDigits: decimals(currency) });
  const rate = rates[currency] ?? 1;
  return (dkk: number) => fmt.format(dkk / rate);
}

export const shortDate = (iso: string, lang: Lang = 'da') =>
  new Date(iso).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'numeric', year: 'numeric' });

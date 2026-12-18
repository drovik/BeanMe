import { createContext, useContext } from 'react';

export type Lang = 'da' | 'en' | 'de';
export const LANGS: Record<Lang, string> = { da: 'Dansk', en: 'English', de: 'Deutsch' };
export const LOCALE: Record<Lang, string> = { da: 'da-DK', en: 'en-GB', de: 'de-DE' };

export function detectLang(): Lang {
  const l = (typeof navigator !== 'undefined' ? navigator.language : 'da').slice(0, 2);
  return l === 'de' || l === 'en' ? l : 'da';
}

// [da, en, de]
const S = {
  tagline: ['Grønne bønner til den bedste pris – leveret til døren', 'Green coffee at the best price – delivered to your door', 'Rohkaffee zum besten Preis – bis vor die Haustür'],
  menu: ['Menu', 'Menu', 'Menü'],
  'nav.': ['Find bønner', 'Find beans', 'Bohnen finden'],
  'nav.blandinger': ['Mine blandinger', 'My blends', 'Meine Mischungen'],
  'nav.lande': ['Lande-guide', 'Origin guide', 'Länder-Guide'],
  'nav.processer': ['Processer forklaret', 'Processes explained', 'Aufbereitungen erklärt'],
  'nav.butikker': ['Butikker', 'Shops', 'Shops'],
  'nav.priser': ['Prisændringer', 'Price changes', 'Preisänderungen'],
  'nav.beregning': ['Sådan regner BeanMe', 'How BeanMe calculates', 'So rechnet BeanMe'],
  'nav.indstillinger': ['Indstillinger', 'Settings', 'Einstellungen'],
  suggest: ['Foreslå en butik eller meld en fejl', 'Suggest a shop or report an error', 'Shop vorschlagen oder Fehler melden'],
  suggestNote: ['Åbner GitHub, hvor du kan skrive forslaget (kræver en GitHub-konto).', 'Opens GitHub, where you can write your suggestion (requires a GitHub account).', 'Öffnet GitHub, wo du deinen Vorschlag schreiben kannst (GitHub-Konto nötig).'],
  back: ['← Find bønner', '← Find beans', '← Bohnen finden'],
  demo: ['Demodata. Butikker og priser er opdigtede.', 'Demo data. Shops and prices are made up.', 'Demodaten. Shops und Preise sind erfunden.'],
  single: ['Enkelt bønne', 'Single bean', 'Einzelne Bohne'],
  blend: ['Min blanding', 'My blend', 'Meine Mischung'],
  country: ['Land', 'Country', 'Land'],
  process: ['Proces', 'Process', 'Aufbereitung'],
  species: ['Art', 'Species', 'Art'],
  all: ['Alle', 'All', 'Alle'],
  allCountries: ['Alle lande', 'All countries', 'Alle Länder'],
  allProcesses: ['Alle processer', 'All processes', 'Alle Aufbereitungen'],
  organicOnly: ['Kun økologisk', 'Organic only', 'Nur Bio'],
  pctLabel: ['Andel i procent', 'Share in percent', 'Anteil in Prozent'],
  removeBean: ['Fjern bønne', 'Remove bean', 'Bohne entfernen'],
  addBean: ['+ Tilføj bønne', '+ Add bean', '+ Bohne hinzufügen'],
  sumOk: ['I alt 100 %', 'Total 100%', 'Summe 100 %'],
  sumBad: ['I alt {sum} % – skal give 100 %', 'Total {sum}% – must add up to 100%', 'Summe {sum} % – muss 100 % ergeben'],
  saveBlend: ['Gem blanding', 'Save blend', 'Mischung speichern'],
  blendName: ['Navn på blandingen', 'Name of the blend', 'Name der Mischung'],
  save: ['Gem', 'Save', 'Speichern'],
  saved: ['Gemt', 'Saved', 'Gespeichert'],
  use: ['Brug', 'Use', 'Verwenden'],
  del: ['Slet', 'Delete', 'Löschen'],
  noSaved: ['Du har ikke gemt nogen blandinger endnu. Lav en under «Min blanding» og tryk «Gem blanding».', 'You have no saved blends yet. Build one under “My blend” and press “Save blend”.', 'Du hast noch keine Mischungen gespeichert. Stelle eine unter „Meine Mischung“ zusammen und tippe auf „Mischung speichern“.'],
  savedLocal: ['Blandinger gemmes kun i denne browser.', 'Blends are stored in this browser only.', 'Mischungen werden nur in diesem Browser gespeichert.'],
  qty: ['Mængde (kg)', 'Quantity (kg)', 'Menge (kg)'],
  deliverTo: ['Leveres til', 'Deliver to', 'Lieferung nach'],
  showPricesIn: ['Vis priser i', 'Show prices in', 'Preise anzeigen in'],
  language: ['Sprog', 'Language', 'Sprache'],
  inStockOnly: ['Kun varer på lager', 'In stock only', 'Nur vorrätige Ware'],
  loadError: ['Kunne ikke hente priser. Tjek forbindelsen og prøv igen.', 'Could not load prices. Check your connection and try again.', 'Preise konnten nicht geladen werden. Prüfe die Verbindung und versuche es erneut.'],
  loading: ['Henter priser…', 'Loading prices…', 'Preise werden geladen …'],
  fillIn: ['Udfyld mængde og en blanding, der giver 100 %, for at se priser.', 'Enter a quantity and a blend that adds up to 100% to see prices.', 'Gib eine Menge und eine Mischung ein, die 100 % ergibt, um Preise zu sehen.'],
  noShops: ['Ingen butikker kan levere {what} til {dest} lige nu. Prøv færre filtre.', 'No shop can deliver {what} to {dest} right now. Try fewer filters.', 'Kein Shop kann {what} derzeit nach {dest} liefern. Versuche es mit weniger Filtern.'],
  and: [' og ', ' and ', ' und '],
  beans: ['bønner', 'beans', 'Bohnen'],
  organicShort: ['øko', 'organic', 'Bio'],
  otherOffers: ['Andre tilbud', 'Other offers', 'Weitere Angebote'],
  otherWays: ['Andre måder at købe på', 'Other ways to buy', 'Andere Kaufmöglichkeiten'],
  footer: ['Priser opdateret {date} · {offers} tilbud fra {shops} butikker · Valutakurser er vejledende.', 'Prices updated {date} · {offers} offers from {shops} shops · Exchange rates are indicative.', 'Preise aktualisiert am {date} · {offers} Angebote aus {shops} Shops · Wechselkurse sind Richtwerte.'],
  bestBuy: ['Bedste køb', 'Best buy', 'Bester Kauf'],
  inclShipping: ['inkl. fragt til {dest}', 'incl. shipping to {dest}', 'inkl. Versand nach {dest}'],
  perKg: ['pr. kg', 'per kg', 'pro kg'],
  ofBlend: ['{pct} % af blandingen', '{pct}% of the blend', '{pct} % der Mischung'],
  youGet: ['du får {got} (skal bruge {need})', 'you get {got} (need {need})', 'du erhältst {got} (benötigt: {need})'],
  notInStock: ['ikke på lager', 'out of stock', 'nicht vorrätig'],
  shipping: ['Fragt', 'Shipping', 'Versand'],
  estimated: ['anslået', 'estimated', 'geschätzt'],
  estimatedNote: ['butikken oplyser først prisen ved kassen', 'the shop only shows the price at checkout', 'der Shop nennt den Preis erst an der Kasse'],
  free: ['Gratis', 'Free', 'Kostenlos'],
  customs: ["Sendes over EU's ydre grænse – told, moms og gebyr kan komme oveni.", 'Crosses the EU’s outer border – customs duty, VAT and fees may be added.', 'Überschreitet die EU-Außengrenze – Zoll, Einfuhrumsatzsteuer und Gebühren können hinzukommen.'],
  totalLine: ['I alt {total} · {perKg} pr. kg', 'Total {total} · {perKg} per kg', 'Gesamt {total} · {perKg} pro kg'],
  since: ['siden {date}', 'since {date}', 'seit {date}'],
  'proc.washed': ['Vasket', 'Washed', 'Gewaschen'],
  'proc.natural': ['Natural', 'Natural', 'Natural'],
  'proc.honey': ['Honey', 'Honey', 'Honey'],
  'proc.anaerobic': ['Anaerob', 'Anaerobic', 'Anaerob'],
  'proc.other': ['Andet', 'Other', 'Andere'],
  // pages
  shopsIntro: ['BeanMe henter priser fra {n} butikker. {m} af dem sender til {dest}.', 'BeanMe reads prices from {n} shops. {m} of them ship to {dest}.', 'BeanMe liest Preise aus {n} Shops. {m} davon liefern nach {dest}.'],
  shopLine: ['{country} · {count} bønner, {stock} på lager · priser i {cur}', '{country} · {count} beans, {stock} in stock · prices in {cur}', '{country} · {count} Bohnen, {stock} vorrätig · Preise in {cur}'],
  shipTo: ['Fragt til {dest}:', 'Shipping to {dest}:', 'Versand nach {dest}:'],
  noShip: ['sender ikke hertil', 'does not ship here', 'liefert nicht hierher'],
  byWeight: ['efter vægt', 'by weight', 'nach Gewicht'],
  freeOver: ['gratis over {amount}', 'free over {amount}', 'kostenlos ab {amount}'],
  approx: ['ca. ', 'approx. ', 'ca. '],
  originsIntro: ['Typisk smag pr. oprindelsesland og den laveste kilopris lige nu med levering til {dest}. Smagen varierer meget fra parti til parti.', 'Typical flavour by origin and the lowest price per kg right now for delivery to {dest}. Flavour varies a lot from lot to lot.', 'Typischer Geschmack je Herkunftsland und der aktuell niedrigste Kilopreis bei Lieferung nach {dest}. Der Geschmack variiert stark von Partie zu Partie.'],
  fromPrice: ['fra {price}/kg · {n} bønner', 'from {price}/kg · {n} beans', 'ab {price}/kg · {n} Bohnen'],
  noneNow: ['ingen på lager til dit land lige nu', 'none in stock for your country right now', 'derzeit nichts vorrätig für dein Land'],
  findThese: ['Find priser', 'Find prices', 'Preise finden'],
  otherOrigins: ['Øvrige lande i udvalget', 'Other origins on offer', 'Weitere Länder im Angebot'],
  changesIntro: ['Bønner, hvor kiloprisen har ændret sig. Historikken starter {date} og opdateres dagligt.', 'Beans whose price per kg has changed. The history starts on {date} and is updated daily.', 'Bohnen, deren Kilopreis sich geändert hat. Die Historie beginnt am {date} und wird täglich aktualisiert.'],
  noChanges: ['Ingen prisændringer registreret endnu.', 'No price changes recorded yet.', 'Noch keine Preisänderungen erfasst.'],
  noHistory: ['Prishistorikken kunne ikke hentes.', 'The price history could not be loaded.', 'Die Preishistorie konnte nicht geladen werden.'],
  settingsNote: ['Indstillingerne gemmes kun i denne browser.', 'Settings are stored in this browser only.', 'Die Einstellungen werden nur in diesem Browser gespeichert.'],
} satisfies Record<string, [string, string, string]>;

export type Key = keyof typeof S;
const INDEX: Record<Lang, number> = { da: 0, en: 1, de: 2 };

export const translate = (lang: Lang) => (key: Key, vars?: Record<string, string | number>) =>
  S[key][INDEX[lang]].replace(/\{(\w+)\}/g, (_, k) => String(vars?.[k] ?? ''));

export const LangContext = createContext<Lang>('da');
export function useT() {
  const lang = useContext(LangContext);
  return { lang, locale: LOCALE[lang], t: translate(lang) };
}

// Generates clearly fictional demo data so the app can be tried before real shops are configured.
// Run: npm run data:demo
import { writeFileSync } from 'node:fs';

let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const rates = { DKK: 1, EUR: 7.46, SEK: 0.68, NOK: 0.64, GBP: 8.9 };

const nordic = ['SE', 'NO', 'FI'];
const eu = ['DE', 'NL', 'BE', 'FR', 'AT', 'PL'];
const shops = [
  { id: 'demo-kbh', name: 'Demo Bønnelager København', country: 'DK', currency: 'DKK', inEU: true, mult: 1.08,
    shipping: [
      { to: ['DK'], tiers: [{ maxKg: 5, price: 49 }, { maxKg: 20, price: 79 }], freeOver: 800 },
      { to: nordic, tiers: [{ maxKg: 5, price: 119 }, { maxKg: 20, price: 199 }] },
    ] },
  { id: 'demo-aar', name: 'Demo Råkaffe Aarhus', country: 'DK', currency: 'DKK', inEU: true, mult: 1.0,
    shipping: [{ to: ['DK'], tiers: [{ maxKg: 10, price: 59 }, { maxKg: 30, price: 99 }], freeOver: 1500 }] },
  { id: 'demo-ham', name: 'Demo Rohkaffee Hamburg', country: 'DE', currency: 'EUR', inEU: true, mult: 0.9,
    shipping: [
      { to: ['DE'], tiers: [{ maxKg: 31, price: 5.9 }], freeOver: 80 },
      { to: ['DK', 'NL', 'BE', 'AT', 'FR', 'PL', 'SE', 'FI'], tiers: [{ maxKg: 10, price: 14.9 }, { maxKg: 31, price: 22.9 }] },
    ] },
  { id: 'demo-rot', name: 'Demo Groene Bonen Rotterdam', country: 'NL', currency: 'EUR', inEU: true, mult: 0.86,
    shipping: [
      { to: ['NL', 'BE'], tiers: [{ maxKg: 30, price: 6.95 }] },
      { to: ['DK', 'DE', 'SE', 'FI', 'FR', 'AT', 'PL'], tiers: [{ maxKg: 5, price: 16.5 }, { maxKg: 15, price: 24.5 }, { maxKg: 30, price: 34 }] },
    ] },
  { id: 'demo-mal', name: 'Demo Råkaffe Malmö', country: 'SE', currency: 'SEK', inEU: true, mult: 0.97,
    shipping: [
      { to: ['SE'], tiers: [{ maxKg: 20, price: 79 }], freeOver: 1200 },
      { to: ['DK', 'FI', 'NO'], tiers: [{ maxKg: 10, price: 149 }, { maxKg: 20, price: 229 }] },
    ] },
  { id: 'demo-lon', name: 'Demo Green Beans London', country: 'GB', currency: 'GBP', inEU: false, mult: 0.84,
    shipping: [
      { to: ['GB'], tiers: [{ maxKg: 30, price: 4.95 }] },
      { to: ['DK', 'NO', ...nordic, ...eu], tiers: [{ maxKg: 10, price: 24 }, { maxKg: 30, price: 39 }] },
    ] },
];

// [origin, base DKK/kg, species, regions]
const origins = [
  ['BR', 82, 'arabica', ['Cerrado', 'Sul de Minas', 'Mogiana']],
  ['CO', 98, 'arabica', ['Huila', 'Nariño', 'Tolima']],
  ['ET', 112, 'arabica', ['Yirgacheffe', 'Sidamo', 'Guji']],
  ['KE', 138, 'arabica', ['Nyeri', 'Kirinyaga']],
  ['GT', 104, 'arabica', ['Antigua', 'Huehuetenango']],
  ['HN', 90, 'arabica', ['Marcala', 'Copán']],
  ['CR', 118, 'arabica', ['Tarrazú', 'West Valley']],
  ['PE', 94, 'arabica', ['Cajamarca', 'Cusco']],
  ['ID', 108, 'arabica', ['Sumatra Mandheling', 'Java']],
  ['RW', 116, 'arabica', ['Nyamasheke']],
  ['IN', 76, 'robusta', ['Kaapi Royale', 'Cherry AA']],
  ['VN', 58, 'robusta', ['Dak Lak']],
  ['UG', 64, 'robusta', ['Bugisu']],
];
const processes = ['washed', 'washed', 'natural', 'natural', 'honey', 'anaerobic'];
const procName = { washed: 'vasket', natural: 'natural', honey: 'honey', anaerobic: 'anaerob' };
const procMult = { washed: 1, natural: 1.03, honey: 1.1, anaerobic: 1.32 };
const round = (v, cur) => (cur === 'EUR' || cur === 'GBP' ? Math.round(v * 10) / 10 : Math.round(v));

const offers = [];
for (const shop of shops) {
  for (const [origin, base, species, regions] of origins) {
    const n = rnd() < 0.2 ? 0 : rnd() < 0.45 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const process = species === 'robusta' ? pick(['washed', 'natural']) : pick(processes);
      const organic = rnd() < 0.25;
      const region = pick(regions);
      const perKg = (base * shop.mult * procMult[process] * (organic ? 1.08 : 1) * (0.92 + rnd() * 0.2)) / rates[shop.currency];
      const sizes = [[1, 1], [5, 0.93], [10, 0.88]];
      if (rnd() < 0.5) sizes.push([25, 0.82]);
      offers.push({
        id: `${shop.id}-${origin.toLowerCase()}-${offers.length}`,
        shopId: shop.id,
        name: `${region} ${procName[process]}${organic ? ' øko' : ''}`,
        origin, region, process, species, organic,
        packs: sizes.map(([kg, d]) => ({ kg, price: round(perKg * kg * d, shop.currency) })),
        url: `https://example.com/${shop.id}`,
        inStock: rnd() > 0.1,
      });
    }
  }
}

const data = {
  demo: true,
  updated: new Date().toISOString().slice(0, 10),
  rates,
  shops: shops.map(({ mult, ...s }) => ({ ...s, url: `https://example.com/${s.id}` })),
  offers,
};
writeFileSync(new URL('../public/data/offers.json', import.meta.url), JSON.stringify(data, null, 1) + '\n');
console.log(`Skrev ${offers.length} demotilbud fra ${shops.length} demobutikker.`);

// Fetches current prices from the shops in scripts/shops.config.json and writes public/data/offers.json.
// Run: npm run data:update
//
// Shop entry:
// {
//   "id": "myshop", "name": "My Shop", "country": "DK", "currency": "DKK", "inEU": true,
//   "url": "https://shop.example", "platform": "shopify",
//   "collection": "green-coffee",            // optional: only this Shopify collection
//   "shipping": [{ "to": ["DK"], "tiers": [{ "maxKg": 20, "price": 59 }], "freeOver": 1000 }]
// }
import { readFileSync, writeFileSync } from 'node:fs';
import { shopifyProductToOffer } from './lib/parse.mjs';

const out = new URL('../public/data/offers.json', import.meta.url);
const config = JSON.parse(readFileSync(new URL('./shops.config.json', import.meta.url), 'utf8'));

if (!config.shops?.length) {
  console.log('Ingen butikker i scripts/shops.config.json – beholder eksisterende data.');
  process.exit(0);
}

async function fetchShopify(shop) {
  const base = shop.url.replace(/\/$/, '') + (shop.collection ? `/collections/${shop.collection}` : '');
  const offers = [];
  for (let page = 1; page <= 20; page++) {
    const res = await fetch(`${base}/products.json?limit=250&page=${page}`, {
      headers: { 'user-agent': 'BeanMe price checker', accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { products = [] } = await res.json();
    for (const p of products) {
      const offer = shopifyProductToOffer(p, shop);
      if (offer) offers.push(offer);
    }
    if (products.length < 250) break;
  }
  return offers;
}

const platforms = { shopify: fetchShopify };
const shops = [];
const offers = [];
for (const shop of config.shops) {
  const run = platforms[shop.platform];
  if (!run) {
    console.warn(`${shop.name}: ukendt platform "${shop.platform}" – springer over.`);
    continue;
  }
  try {
    const found = await run(shop);
    console.log(`${shop.name}: ${found.length} tilbud`);
    if (!found.length) continue;
    const { platform, collection, ...publicShop } = shop;
    shops.push(publicShop);
    offers.push(...found);
  } catch (err) {
    console.warn(`${shop.name}: fejlede (${err.message}) – springer over.`);
  }
}

if (!offers.length) {
  console.error('Ingen tilbud hentet – beholder eksisterende data.');
  process.exit(1);
}

const data = { demo: false, updated: new Date().toISOString().slice(0, 10), rates: config.rates, shops, offers };
writeFileSync(out, JSON.stringify(data) + '\n');
console.log(`Skrev ${offers.length} tilbud fra ${shops.length} butikker.`);

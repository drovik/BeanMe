// Fetches current prices from the shops in scripts/shops.config.json and writes public/data/offers.json.
// Run: npm run data:update
//
// Shop entry:
// {
//   "id": "myshop", "name": "My Shop", "country": "DK", "currency": "DKK", "inEU": true,
//   "url": "https://shop.example", "platform": "shopify",
//   "collection": "green-coffee",            // optional: only this Shopify collection
//   "originCollections": "^coffee-from-(.+)$", // optional: regex for per-country collections (group 1 = country)
//   "exclude": "subscription|sample",        // optional: regex for product titles to skip
//   "shipping": [{ "to": ["DK"], "tiers": [{ "maxKg": 20, "price": 59 }], "freeOver": 1000 }]
// }
import { readFileSync, writeFileSync } from 'node:fs';
import {
  cremashopCardsToOffers, detectOrigin, mergeSizes, shopifyProductToOffer, woocommerceProductToOffer,
} from './lib/parse.mjs';

const out = new URL('../public/data/offers.json', import.meta.url);
const config = JSON.parse(readFileSync(new URL('./shops.config.json', import.meta.url), 'utf8'));

if (!config.shops?.length) {
  console.log('Ingen butikker i scripts/shops.config.json – beholder eksisterende data.');
  process.exit(0);
}

const headers = { 'user-agent': 'BeanMe price checker' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  await pause(300);
  const res = await fetch(url, { headers: { ...headers, accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function shopifyPages(base, key) {
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const items = (await getJson(`${base}/${key}.json?limit=250&page=${page}`))[key] ?? [];
    all.push(...items);
    if (items.length < 250) break;
  }
  return all;
}

async function fetchShopify(shop) {
  const root = shop.url.replace(/\/$/, '');
  const sources = []; // [products path, origin hint]
  if (shop.originCollections) {
    // The shop has one collection per origin country: the collection tells us where a coffee is from.
    const pattern = new RegExp(shop.originCollections);
    // Collection handles are only stable on the shop's main storefront, not on translated ones.
    const main = (shop.collectionsUrl ?? shop.url).replace(/\/$/, '');
    for (const c of await shopifyPages(main, 'collections')) {
      const m = pattern.exec(c.handle);
      const origin = m && detectOrigin((m[1] ?? c.handle).replace(/-/g, ' '));
      if (origin && c.products_count !== 0) sources.push([`/collections/${c.handle}`, origin]);
    }
  } else {
    sources.push([shop.collection ? `/collections/${shop.collection}` : '', undefined]);
  }
  const offers = new Map();
  for (const [path, origin] of sources) {
    for (const p of await shopifyPages(root + path, 'products')) {
      const offer = shopifyProductToOffer(p, shop, origin);
      if (offer && !offers.has(offer.id)) offers.set(offer.id, offer);
    }
  }
  // Where the title does not name the process, use the shop's own process collections (later entries win).
  for (const [process, handle] of Object.entries(shop.processCollections ?? {})) {
    for (const p of await shopifyPages(`${root}/collections/${handle}`, 'products')) {
      const offer = offers.get(`${shop.id}-${p.handle ?? p.id}`);
      if (offer && (offer.process === 'other' || process === 'anaerobic')) offer.process = process;
    }
  }
  return shop.mergeSizes ? mergeSizes([...offers.values()]) : [...offers.values()];
}

async function fetchWooCommerce(shop) {
  const root = shop.url.replace(/\/$/, '');
  const offers = [];
  for (let page = 1; page <= 20; page++) {
    const products = await getJson(
      `${root}/wp-json/wc/store/v1/products?per_page=100&page=${page}&category=${encodeURIComponent(shop.category)}`,
    );
    for (const p of products) {
      if (!p.categories?.some((c) => c.slug === shop.category)) continue;
      const offer = woocommerceProductToOffer(p, shop);
      if (offer) offers.push(offer);
    }
    if (products.length < 100) break;
  }
  return offers;
}

async function fetchCremashop(shop) {
  const offers = [];
  for (const path of shop.paths) {
    await pause(300);
    const res = await fetch(new URL(path, shop.url), { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
    offers.push(...cremashopCardsToOffers(await res.text(), shop));
  }
  return offers;
}

const platforms = { shopify: fetchShopify, woocommerce: fetchWooCommerce, cremashop: fetchCremashop };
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
    const { platform, collection, originCollections, collectionsUrl, processCollections, exclude, paths, category, mergeSizes: _merge, ...publicShop } = shop;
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

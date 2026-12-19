// Fetches current prices from the shops in scripts/shops.config.json and writes public/data/offers.json.
// Run: npm run data:update            (all shops)
//      npm run data:update -- gcc crema  (only these shop ids; the other shops keep their current data)
//
// Shop entry:
// {
//   "id": "myshop", "name": "My Shop", "country": "DK", "currency": "DKK", "inEU": true,
//   "url": "https://shop.example", "platform": "shopify",
//   "collection": "green-coffee",            // optional: only this Shopify collection
//   "originCollections": "^coffee-from-(.+)$", // optional: regex for per-country collections (group 1 = country)
//   "exclude": "subscription|sample",        // optional: regex for product titles to skip
//   "market": "DK",                          // optional (Shopify): buyer country the prices should apply to
//   "shipping": [{ "to": ["DK"], "tiers": [{ "maxKg": 20, "price": 59 }], "freeOver": 1000 }]
// }
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  accumoloListing, jsonLdProductToOffer, magentoGraphqlToOffers,
  cremashopCardsToOffers, detectOrigin, detectProcess, parseKg, isotopeListToOffers, magentoListToOffers, mergeSizes, shopifyProductToOffer,
  shopware5ListToOffers, shopwareListing, shopwareProductPage, woocommerceProductToOffer,
} from './lib/parse.mjs';

const out = new URL('../public/data/offers.json', import.meta.url);
const historyFile = new URL('../public/data/history.json', import.meta.url);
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

async function shopifyPages(base, key, market) {
  // Without an explicit buyer country Shopify prices follow the visitor's location (currency and VAT).
  const country = market ? `&country=${market}` : '';
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const items = (await getJson(`${base}/${key}.json?limit=250&page=${page}${country}`))[key] ?? [];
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
    for (const p of await shopifyPages(root + path, 'products', shop.market)) {
      const offer = shopifyProductToOffer(p, shop, origin);
      if (offer && !offers.has(offer.id)) offers.set(offer.id, offer);
    }
  }
  // Where the title does not name the process, use the shop's own process collections (later entries win).
  for (const [process, handle] of Object.entries(shop.processCollections ?? {})) {
    for (const p of await shopifyPages(`${root}/collections/${handle}`, 'products', shop.market)) {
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
      // Sizes of a variable product are separate records: fetch each to get its price.
      const variations = [];
      if (p.type === 'variable') {
        for (const v of (p.variations ?? []).slice(0, 12)) variations.push(await getJson(`${root}/wp-json/wc/store/v1/products/${v.id}`));
      }
      const offer = woocommerceProductToOffer(p, shop, variations);
      if (offer) offers.push(offer);
    }
    if (products.length < 100) break;
  }
  return offers;
}

async function getText(url) {
  await pause(300);
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

// Shops where a category page lists every product with its price.
const fetchPages = (parse) => async (shop) => {
  const offers = new Map();
  for (const path of shop.paths) {
    for (const offer of parse(await getText(new URL(path, shop.url)), shop)) offers.set(offer.id, offer);
  }
  return [...offers.values()];
};

async function fetchShopware(shop) {
  const offers = [];
  for (const path of shop.paths) {
    const products = [];
    for (let page = 1; page <= 20; page++) {
      const found = shopwareListing(await getText(`${new URL(path, shop.url)}?p=${page}`));
      const fresh = found.filter((f) => !products.some((p) => p.url === f.url));
      products.push(...fresh);
      if (!fresh.length) break;
    }
    for (const { name, url } of products) {
      const origin = detectOrigin(name);
      if (!origin || (shop.exclude && new RegExp(shop.exclude, 'i').test(name))) continue;
      // The category page only shows the smallest bag: each other size has its own page, found via the switch endpoint.
      const page = shopwareProductPage(await getText(url));
      const sizes = (onlyAvailable) => page.options.filter((o) => o.kg && (!onlyAvailable || o.available));
      let inStock = sizes(true).length > 0;
      const packs = [];
      const unitKg = page.options.length ? null : parseKg(name);
      if (unitKg) {
        // One product per bag size, cheaper per bag when buying several: each discount step becomes a "pack" of that many bags.
        inStock = page.inStock;
        const tiers = page.tiers.length ? page.tiers : [{ qty: 1, price: page.price }];
        for (const t of tiers) if (t.price > 0) packs.push({ kg: Math.round(t.qty * unitKg * 1000) / 1000, price: Math.round(t.qty * t.price * 100) / 100 });
      }
      for (const o of sizes(inStock)) {
        let price = page.price;
        if (!o.selected) {
          if (!page.switchUrl) continue;
          const query = new URLSearchParams({ options: JSON.stringify({ [o.group]: o.id }), switched: o.group });
          const variant = await getJson(`${page.switchUrl}?${query}`);
          price = shopwareProductPage(await getText(variant.url)).price;
        }
        if (price > 0) packs.push({ kg: o.kg, price });
      }
      if (!packs.length) continue;
      offers.push({
        id: `${shop.id}-${url.split('/').filter(Boolean).pop()}`,
        shopId: shop.id,
        name,
        origin,
        process: detectProcess(name),
        species: /robusta/i.test(name) ? 'robusta' : 'arabica',
        organic: /organic|\bbio\b/i.test(name),
        packs: packs.sort((a, b) => a.kg - b.kg),
        url,
        inStock,
      });
    }
  }
  return offers;
}

// A category page linking to product pages that carry schema.org product data.
async function fetchAccumolo(shop) {
  const offers = new Map();
  for (const path of shop.paths) {
    for (const url of accumoloListing(await getText(new URL(path, shop.url)), shop.url)) {
      const offer = jsonLdProductToOffer(await getText(url), shop, url);
      if (offer) offers.set(offer.id, offer);
    }
  }
  return [...offers.values()];
}

// Magento shops whose storefront is a JavaScript app: read the same public GraphQL endpoint the storefront uses.
async function fetchMagentoGraphql(shop) {
  const query = `{ products(filter:{category_id:{eq:"${shop.category}"}}, pageSize:200) { items { name url_key url_suffix stock_status price_range { minimum_price { final_price { value } } } } } }`;
  await pause(300);
  const res = await fetch(new URL('/graphql', shop.url), {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for GraphQL`);
  return magentoGraphqlToOffers((await res.json()).data?.products?.items ?? [], shop);
}

const platforms = {
  accumolo: fetchAccumolo,
  'magento-graphql': fetchMagentoGraphql,
  shopify: fetchShopify,
  woocommerce: fetchWooCommerce,
  shopware: fetchShopware,
  cremashop: fetchPages(cremashopCardsToOffers),
  magento: fetchPages(magentoListToOffers),
  shopware5: fetchPages(shopware5ListToOffers),
  isotope: fetchPages(isotopeListToOffers),
};
const only = process.argv.slice(2);
const previous = only.length ? JSON.parse(readFileSync(out, 'utf8')) : null;
const shops = [];
const offers = [];
for (const shop of config.shops) {
  if (previous && !only.includes(shop.id)) {
    const kept = previous.shops.find((s) => s.id === shop.id);
    if (kept) {
      shops.push(kept);
      offers.push(...previous.offers.filter((o) => o.shopId === shop.id));
    }
    continue;
  }
  const run = platforms[shop.platform];
  if (!run) {
    console.warn(`${shop.name}: ukendt platform "${shop.platform}" – springer over.`);
    continue;
  }
  try {
    const found = await run(shop);
    console.log(`${shop.name}: ${found.length} tilbud`);
    if (!found.length) continue;
    const { platform, collection, originCollections, collectionsUrl, processCollections, market, exclude, paths, packKg, category, mergeSizes: _merge, ...publicShop } = shop;
    shops.push(publicShop);
    offers.push(...found);
  } catch (err) {
    console.warn(`${shop.name}: fejlede (${err.message}) – springer over.`);
  }
}

// Decaf is a different product: leave it out so it is never picked as the cheapest "Colombia".
const decaf = /decaf|d[eé]caf|entkoffein|koffeinfri|cafe[iï]nevrij|descafeinad|swiss water|sugarcane process/i;
for (let i = offers.length - 1; i >= 0; i--) if (decaf.test(offers[i].name)) offers.splice(i, 1);

if (!offers.length) {
  console.error('Ingen tilbud hentet – beholder eksisterende data.');
  process.exit(1);
}

const data = { demo: false, updated: new Date().toISOString().slice(0, 10), rates: config.rates, shops, offers };
writeFileSync(out, JSON.stringify(data) + '\n');
console.log(`Skrev ${offers.length} tilbud fra ${shops.length} butikker.`);

// Price history, kept in the repository: per offer the lowest price per kg (shop currency),
// with one [date, price] entry each time it changes.
const history = existsSync(historyFile) ? JSON.parse(readFileSync(historyFile, 'utf8')) : { since: data.updated, prices: {} };
let changed = 0;
for (const offer of offers) {
  const perKg = Math.round(Math.min(...offer.packs.map((p) => p.price / p.kg)) * 100) / 100;
  const points = (history.prices[offer.id] ??= []);
  const last = points[points.length - 1];
  // Shops that convert from another currency move by a fraction of a percent every day: not a price change.
  if (last && Math.abs(perKg / last[1] - 1) < 0.01) continue;
  if (last && last[0] === data.updated) last[1] = perKg; // several runs on one day: keep the latest
  else points.push([data.updated, perKg]);
  if (last) changed++;
}
const sorted = Object.fromEntries(Object.keys(history.prices).sort().map((id) => [id, history.prices[id]]));
writeFileSync(historyFile, `{"since":${JSON.stringify(history.since)},"prices":{\n${Object.entries(sorted).map(([id, pts]) => `${JSON.stringify(id)}:${JSON.stringify(pts)}`).join(',\n')}\n}}\n`);
console.log(`Prishistorik: ${Object.keys(sorted).length} bønner, ${changed} prisændringer siden sidst.`);

// Turns raw shop product listings into BeanMe offers.

const ORIGINS = {
  BR: ['brazil', 'brasil', 'brasilien'],
  CO: ['colombia', 'kolumbien', 'columbia'],
  ET: ['ethiopi', 'etiopi', 'äthiopien'],
  KE: ['kenya', 'kenia'],
  GT: ['guatemala'],
  HN: ['hondura'],
  CR: ['costa rica'],
  PE: ['peru'],
  ID: ['indonesi', 'sumatra', 'java', 'sulawesi', 'bali', 'flores'],
  RW: ['rwanda', 'ruanda'],
  IN: ['india', 'indien'],
  VN: ['vietnam'],
  UG: ['uganda', 'oeganda'],
  SV: ['el salvador'],
  NI: ['nicaragua', 'nicarragua'],
  MX: ['mexic', 'mexik'],
  TZ: ['tanzania', 'tansania'],
  BI: ['burundi'],
  PA: ['panama'],
  BO: ['bolivia', 'bolivien'],
  EC: ['ecuador'],
  YE: ['yemen', 'jemen'],
  PG: ['papua'],
  CN: ['china', 'kina', 'yunnan'],
  DO: ['dominica', 'dominikan'],
  CU: ['cuba', 'kuba'],
  PH: ['philippines', 'filippinerne'],
  MW: ['malawi'],
  MM: ['myanmar', 'burma'],
  TH: ['thailand'],
  TL: ['timor'],
  ZM: ['zambia'],
  ZA: ['south africa', 'sydafrika'],
  SS: ['south sudan', 'sydsudan'],
  CD: ['congo'],
  LA: ['laos'],
  NP: ['nepal'],
  JM: ['jamaica', 'jamaika'],
  HT: ['haiti'],
  GN: ['guinea'],
  CM: ['cameroon', 'kameroen', 'kamerun'],
  VE: ['venezuela'],
  SH: ['saint helena', 'st. helena'],
  US: ['hawai'],
};

const has = (text, words) => words.some((w) => new RegExp(`(^|[^a-zæøåäöü])${w}`, 'i').test(text));

export function detectOrigin(text) {
  for (const [code, names] of Object.entries(ORIGINS)) if (has(text, names)) return code;
  return null;
}

export function detectProcess(text) {
  if (has(text, ['anaerob', 'carbonic', 'kulsyre', 'ferment', 'gæret', 'thermal shock', 'termisk chok'])) return 'anaerobic';
  if (has(text, ['honey', 'honning', 'pulped natural', 'semi-washed', 'semi washed'])) return 'honey';
  if (has(text, ['natural', 'naturlig', 'unwashed', 'dry process', 'tørret', 'bærtørret', 'soltørret', 'ungewaschen'])) return 'natural';
  if (has(text, ['washed', 'vasket', 'gewaschen', 'gewassen', 'tvättad', 'wet process', 'lavado'])) return 'washed';
  return 'other';
}

/** Weight in kg from text like "5 kg", "500g" or "2,5 kg". */
export function parseKg(text) {
  const m = /(\d+(?:[.,]\d+)?)\s*(kg|kilo|g|gram)\b/i.exec(text ?? '');
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  return /^k/i.test(m[2]) ? n : n / 1000;
}

/**
 * One product from a Shopify `products.json` feed -> offer, or null if it is not a green coffee we can place.
 * `originHint` is the country of the shop collection the product was found in, when known.
 */
export function shopifyProductToOffer(product, shop, originHint) {
  const tags = Array.isArray(product.tags) ? product.tags.join(' ') : (product.tags ?? '');
  const head = `${product.title} ${tags} ${product.product_type ?? ''}`;
  // Only the title, tags and type are trusted: descriptions routinely mention other countries and processes.
  const origin = originHint ?? detectOrigin(head);
  if (!origin) return null;
  if (shop.exclude && new RegExp(shop.exclude, 'i').test(product.title)) return null;

  // Prefer the bag sizes that can be bought right now; fall back to all sizes for sold-out coffees.
  const sizes = (onlyAvailable) => {
    const bySize = new Map();
    for (const v of product.variants ?? []) {
      if (onlyAvailable && v.available === false) continue;
      const kg = parseKg(v.title) ?? (v.grams > 0 ? v.grams / 1000 : null) ?? parseKg(product.title);
      const price = parseFloat(v.price);
      if (!kg || !(price > 0)) continue;
      if (!bySize.has(kg) || price < bySize.get(kg)) bySize.set(kg, price);
    }
    return bySize;
  };
  let bySize = sizes(true);
  const inStock = bySize.size > 0;
  if (!inStock) bySize = sizes(false);
  if (!bySize.size) return null;

  return {
    id: `${shop.id}-${product.handle ?? product.id}`,
    shopId: shop.id,
    name: product.title,
    origin,
    process: detectProcess(head),
    species: has(head, ['robusta', 'canephora']) ? 'robusta' : 'arabica',
    organic: has(head, ['organic', 'økolog', 'øko', 'bio', 'ekolog']),
    packs: [...bySize].map(([kg, price]) => ({ kg, price })).sort((a, b) => a.kg - b.kg),
    url: `${shop.url.replace(/\/$/, '')}/products/${product.handle}`,
    inStock,
  };
}

/** Product cards from a Cremashop category page -> offers. Each product is one bag; the size is in the title. */
export function cremashopCardsToOffers(html, shop) {
  const decode = (t) =>
    t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
  const offers = [];
  for (const card of html.split('card product-card').slice(1)) {
    const link = /<a class="stretched-link"\s+href="([^"]+)"[^>]*>([^<]+)<\/a>/.exec(card);
    const price = /<div class="product-price">\s*<span>\s*([\d.]+,\d{2})\s*[A-Z]{3}/.exec(card);
    if (!link || !price) continue;
    const name = decode(link[2]);
    const origin = detectOrigin(name);
    const kg = parseKg(name);
    if (!origin || !kg) continue;
    offers.push({
      id: `${shop.id}-${link[1].split('/').filter(Boolean).pop()}`,
      shopId: shop.id,
      name,
      origin,
      process: detectProcess(name),
      species: has(name, ['robusta']) ? 'robusta' : 'arabica',
      organic: has(name, ['organic', 'økolog', 'øko']),
      packs: [{ kg, price: parseFloat(price[1].replace(/\./g, '').replace(',', '.')) }],
      url: new URL(link[1], shop.url).href,
      inStock: true,
    });
  }
  return offers;
}

const decodeEntities = (t) =>
  String(t)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"');

/** One product from the WooCommerce Store API (`/wp-json/wc/store/v1/products`) -> offer, or null. */
export function woocommerceProductToOffer(product, shop, variations) {
  if (product.type !== 'simple' && !variations?.length) return null;
  const name = decodeEntities(product.name).trim();
  if (shop.exclude && new RegExp(shop.exclude, 'i').test(name)) return null;
  // Some shops keep country and process in product attributes instead of the title.
  const attr = (pattern) =>
    (product.attributes ?? [])
      .filter((a) => pattern.test(a.name))
      .flatMap((a) => (a.terms ?? []).map((t) => t.name))
      .join(' ');
  const origin = detectOrigin(attr(/country|origin|land|oprindelse/i)) ?? detectOrigin(name);
  const weight = parseFloat(product.weight);
  // The weight field is in grams or kg depending on the shop's settings.
  const kg = parseKg(name) ?? (weight > 50 ? weight / 1000 : weight > 0 ? weight : null);
  const price = Number(product.prices?.price) / 10 ** (product.prices?.currency_minor_unit ?? 2);
  // A product sold in several sizes: `variations` are its size variants, each fetched as a product of its own.
  const sizes = (variations ?? []).map((v) => {
    const size = v.variation ?? '';
    return {
      kg: parseKg(size) ?? (/gewicht|weight|vægt|kilo/i.test(size) ? parseFloat(/(\d+(?:[.,]\d+)?)\s*$/.exec(size)?.[1].replace(',', '.')) || null : null),
      price: Number(v.prices?.price) / 10 ** (v.prices?.currency_minor_unit ?? 2),
      available: v.is_in_stock !== false && v.is_purchasable !== false,
    };
  }).filter((v) => v.kg && v.price > 0);
  if (variations?.length) {
    if (!origin || !sizes.length) return null;
  } else if (!origin || !kg || !(price > 0)) return null;
  const buyable = sizes.filter((v) => v.available);
  return {
    id: `${shop.id}-${product.slug ?? product.id}`,
    shopId: shop.id,
    name,
    origin,
    process: detectProcess(`${name} ${attr(/process|proces/i)}`),
    species: has(name, ['robusta']) ? 'robusta' : 'arabica',
    organic: has(name, ['organic', 'økolog', 'øko', 'bio']),
    packs: variations?.length
      ? (buyable.length ? buyable : sizes).map(({ kg, price }) => ({ kg, price })).sort((a, b) => a.kg - b.kg)
      : [{ kg, price }],
    url: product.permalink,
    inStock: variations?.length ? buyable.length > 0 : product.is_in_stock !== false && product.is_purchasable !== false,
  };
}

/** For shops that list every bag size as its own product ("Kenya AA 1kg", "Kenya AA 2kg"): merge them into one offer. */
export function mergeSizes(offers) {
  const merged = new Map();
  for (const offer of offers) {
    const name = offer.name.replace(/[\s,(-]*\d+(?:[.,]\d+)?\s*(?:kg|g)\)?\s*$/i, '').trim();
    const key = `${offer.shopId}|${name.toLowerCase()}`;
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, { ...offer, name, packs: [...offer.packs] });
      continue;
    }
    // Sold-out sizes only count when no size of this coffee is in stock.
    if (offer.inStock && !prev.inStock) Object.assign(prev, { packs: [], inStock: true, url: offer.url, id: offer.id });
    if (offer.inStock === prev.inStock) prev.packs.push(...offer.packs);
  }
  for (const o of merged.values()) o.packs.sort((a, b) => a.kg - b.kg);
  return [...merged.values()];
}

const stripTags = (t) => decodeEntities(t.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Product tiles from a Magento category page -> offers. Each product is one bag; the size is in the title. */
export function magentoListToOffers(html, shop) {
  const offers = [];
  for (const item of html.split('product-item-info').slice(1)) {
    const link = /class="product-item-link"\s+href="([^"]+)">([^<]+)</.exec(item);
    const price = /data-price-amount="([\d.]+)"/.exec(item);
    if (!link || !price) continue;
    const name = stripTags(link[2]);
    const origin = detectOrigin(name);
    const kg = parseKg(name);
    if (!origin || !kg) continue;
    offers.push({
      id: `${shop.id}-${link[1].split('/').filter(Boolean).pop()}`,
      shopId: shop.id,
      name,
      origin,
      process: detectProcess(name),
      species: has(name, ['robusta']) ? 'robusta' : 'arabica',
      organic: has(name, ['organic', 'biologisch', 'bio']),
      packs: [{ kg, price: parseFloat(price[1]) }],
      url: link[1],
      inStock: item.includes('tocart'),
    });
  }
  return offers;
}

/** Product tiles from a Shopware 6 category page -> [{ name, url }]. */
export function shopwareListing(html) {
  const products = [];
  for (const box of html.split('class="card product-box').slice(1)) {
    const name = /&quot;name&quot;:&quot;(.*?)&quot;[,}]/.exec(box);
    const url = /<a[^>]*href="(https?:[^"]+)"[^>]*class="[^"]*product-name|class="[^"]*product-name[^"]*"[^>]*href="(https?:[^"]+)"/.exec(box);
    if (!name || !url) continue;
    products.push({ name: JSON.parse(`"${decodeEntities(name[1])}"`), url: url[1] ?? url[2] });
  }
  return products;
}

/** A Shopware 6 product page -> the shown variant's price plus the size options that can be switched to. */
export function shopwareProductPage(html) {
  const price = /property="product:price:amount"\s+content="([\d.]+)"/.exec(html);
  const sw = /data-variant-switch-options="([^"]+)"/.exec(html);
  const options = [];
  const re = /<input type="radio"\s+name="([0-9a-f]+)"\s+value="([0-9a-f]+)"([^>]*product-detail-configurator-option-input[^>]*)>\s*<label[^>]*>([\s\S]*?)<\/label>/g;
  for (let m; (m = re.exec(html)); ) {
    options.push({
      group: m[1],
      id: m[2],
      kg: parseKg(stripTags(m[4])),
      available: /is-combinable/.test(m[3]),
      selected: /checked/.test(m[3]),
    });
  }
  // Quantity discounts: "from 3 pieces: 15.00 each".
  const tiers = [];
  const tierRe = /<meta itemprop="price" content="([\d.]+)"\s*\/?>[\s\S]{0,200}?product-block-prices-quantity">\s*(\d+)\s*</g;
  for (let m; (m = tierRe.exec(html)); ) tiers.push({ qty: Number(m[2]), price: parseFloat(m[1]) });
  return {
    tiers,
    inStock: !/itemprop="availability"\s+href="[^"]*(OutOfStock|SoldOut|Discontinued)/i.test(html),
    price: price ? parseFloat(price[1]) : null,
    switchUrl: sw ? JSON.parse(decodeEntities(sw[1])).url : null,
    options,
  };
}

const euroPrice = (t) => parseFloat(t.replace(/\./g, '').replace(',', '.'));

/** Product tiles from a Shopware 5 category page -> offers. The tile has no bag size, so the shop config gives it (`packKg`). */
export function shopware5ListToOffers(html, shop) {
  const offers = [];
  for (const box of html.split('product--box').slice(1)) {
    const link = /<a class="box-custom--info" href="([^"]+)"|<a href="([^"]+)"[^>]*class="product--title"/.exec(box);
    const name = /class="(?:info--name|product--title)"[^>]*>([^<]+)</.exec(box);
    const price = /class="(?:info--price|price--default[^"]*)"[^>]*>\s*([\d.]+,\d{2})/.exec(box);
    if (!link || !name || !price) continue;
    const title = stripTags(name[1]);
    const origin = detectOrigin(title);
    if (!origin) continue;
    const url = (link[1] ?? link[2]).split('?')[0];
    offers.push({
      id: `${shop.id}-${url.split('/').filter(Boolean).pop()}`,
      shopId: shop.id,
      name: title,
      origin,
      process: detectProcess(title),
      species: has(title, ['robusta', 'canephora']) ? 'robusta' : 'arabica',
      organic: has(title, ['organic', 'bio']),
      packs: [{ kg: parseKg(title) ?? shop.packKg ?? 1, price: euroPrice(price[1]) }],
      url,
      inStock: true,
    });
  }
  return offers;
}

/** Products from a Contao Isotope list page (price shown for the pre-selected bag size, base price per kg) -> offers. */
export function isotopeListToOffers(html, shop) {
  const offers = [];
  for (const block of html.split(/<form [^>]*data-details="/).slice(1)) {
    const head = /^([^"?]+)[^"]*"\s+data-name="([^"]+)"/.exec(block);
    const perKg = /class="baseprice">[^\d]*([\d.]+,\d{2})[\s\S]{0,60}?\/kg/.exec(block);
    if (!head || !perKg) continue;
    const name = stripTags(head[2]);
    const origin = detectOrigin(name);
    if (!origin) continue;
    const prep = /Aufbereitung:\s*([^<]+)/.exec(block);
    offers.push({
      id: `${shop.id}-${head[1].split('/').pop().replace(/\.html$/, '')}`,
      shopId: shop.id,
      name,
      origin,
      process: detectProcess(`${name} ${prep ? prep[1] : ''}`),
      species: /Sorte:\s*Robusta/i.test(block) || has(name, ['robusta']) ? 'robusta' : 'arabica',
      organic: has(name, ['organic', 'bio']),
      packs: [{ kg: 1, price: euroPrice(perKg[1]) }],
      url: new URL(head[1], shop.url).href,
      inStock: block.includes('add_to_cart'),
    });
  }
  return offers;
}

/** Links to product pages on an Accumolo (fotoagent.dk) category page. */
export function accumoloListing(html, baseUrl) {
  const urls = new Set();
  for (const m of html.matchAll(/class="item item-card[\s\S]{0,400}?<a href="([^"]+)"/g)) urls.add(new URL(m[1], baseUrl).href);
  return [...urls];
}

/**
 * A product page with schema.org JSON-LD (`ProductGroup` with one variant per bag size) -> offer, or null.
 * Quantity discounts ("price each when buying 2") become packs of that many bags.
 */
export function jsonLdProductToOffer(html, shop, url) {
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let group;
    try {
      group = JSON.parse(m[1]);
    } catch {
      continue;
    }
    if (group?.['@type'] !== 'ProductGroup' || !group.hasVariant?.length) continue;
    const buyable = [];
    const soldOut = [];
    let name = '';
    for (const v of group.hasVariant) {
      const size = /^(.*?)\s+-\s+([^-]*)$/.exec(v.name ?? '');
      const kg = parseKg(size ? size[2] : v.name);
      if (!kg) continue;
      name ||= (size ? size[1] : v.name).replace(/\s*[–-]\s*rå bønner\s*$/i, '').trim();
      const tiers = v.offers?.offers ?? (v.offers ? [v.offers] : []);
      for (const o of tiers) {
        const available = /InStock|LimitedAvailability/.test(o.availability ?? '');
        const qty = o.eligibleQuantity?.minValue ?? 1;
        if (!(o.price > 0)) continue;
        (available ? buyable : soldOut).push({ kg: Math.round(qty * kg * 1000) / 1000, price: Math.round(qty * o.price * 100) / 100 });
      }
    }
    // Sold-out sizes only count when no size of this coffee is in stock.
    const inStock = buyable.length > 0;
    const packs = inStock ? buyable : soldOut;
    const origin = detectOrigin(name);
    if (!origin || !packs.length || (shop.exclude && new RegExp(shop.exclude, 'i').test(name))) return null;
    const unique = [...new Map(packs.sort((a, b) => a.kg - b.kg || a.price - b.price).map((p) => [p.kg, p])).values()].reverse();
    return {
      id: `${shop.id}-${url.split('?')[0].split('/').filter(Boolean).pop()}`,
      shopId: shop.id,
      name,
      origin,
      process: detectProcess(name),
      species: has(name, ['robusta']) ? 'robusta' : 'arabica',
      organic: has(name, ['organic', 'økolog', 'øko']) || /økologisk/i.test(url.replace(/oe/g, 'ø')),
      packs: unique.reverse(),
      url: url.split('?')[0],
      inStock,
    };
  }
  return null;
}

/** Products from a Magento GraphQL `products` query, one product per bag size -> one offer per coffee. */
export function magentoGraphqlToOffers(items, shop) {
  const merged = new Map();
  for (const p of items) {
    const kg = parseKg(p.name);
    const price = Math.round((p.price_range?.minimum_price?.final_price?.value ?? 0) * 100) / 100;
    const name = p.name
      .replace(/[\s,-]*\d+(?:[.,]\d+)?\s*(?:kg|g)\s*$/i, '')
      .replace(/[\s,-]*grønne bønner\s*$/i, '')
      .trim();
    const origin = detectOrigin(name);
    if (!kg || !(price > 0) || !origin || (shop.exclude && new RegExp(shop.exclude, 'i').test(name))) continue;
    const inStock = p.stock_status === 'IN_STOCK';
    const key = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const prev = merged.get(key);
    const offer = {
      id: `${shop.id}-${key}`,
      shopId: shop.id,
      name: name.replace(/,/g, ''),
      origin,
      process: detectProcess(name),
      species: has(name, ['robusta']) ? 'robusta' : 'arabica',
      organic: has(name, ['organic', 'økolog', 'øko']),
      packs: [{ kg, price }],
      url: new URL(`/${p.url_key}${p.url_suffix ?? ''}`, shop.url).href,
      inStock,
    };
    if (!prev || (inStock && !prev.inStock)) merged.set(key, prev && prev.inStock === inStock ? prev : offer);
    else if (inStock === prev.inStock) prev.packs.push(...offer.packs);
  }
  for (const o of merged.values()) o.packs.sort((a, b) => a.kg - b.kg);
  return [...merged.values()];
}

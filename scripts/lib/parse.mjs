// Turns raw shop product listings into BeanMe offers.

const ORIGINS = {
  BR: ['brazil', 'brasil', 'brasilien'],
  CO: ['colombia', 'kolumbien', 'columbia'],
  ET: ['ethiopia', 'etiopien', 'äthiopien', 'etiopia'],
  KE: ['kenya', 'kenia'],
  GT: ['guatemala'],
  HN: ['honduras'],
  CR: ['costa rica'],
  PE: ['peru'],
  ID: ['indonesia', 'indonesien', 'sumatra', 'java', 'sulawesi'],
  RW: ['rwanda', 'ruanda'],
  IN: ['india', 'indien'],
  VN: ['vietnam'],
  UG: ['uganda'],
  SV: ['el salvador'],
  NI: ['nicaragua'],
  MX: ['mexico', 'mexiko'],
  TZ: ['tanzania', 'tansania'],
  BI: ['burundi'],
  PA: ['panama'],
  BO: ['bolivia', 'bolivien'],
  EC: ['ecuador'],
  YE: ['yemen', 'jemen'],
  PG: ['papua'],
  CN: ['china', 'kina', 'yunnan'],
  DO: ['dominican', 'dominikan'],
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
  JM: ['jamaica'],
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
  if (has(text, ['washed', 'vasket', 'gewaschen', 'tvättad', 'wet process'])) return 'washed';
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
  const body = String(product.body_html ?? '').replace(/<[^>]+>/g, ' ');
  // Product descriptions often mention other countries, so only trust them when the shop has no country collections.
  const origin = originHint ?? detectOrigin(head) ?? (shop.originCollections ? null : detectOrigin(body));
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

  let process = detectProcess(head);
  if (process === 'other') process = detectProcess(body);
  return {
    id: `${shop.id}-${product.handle ?? product.id}`,
    shopId: shop.id,
    name: product.title,
    origin,
    process,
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

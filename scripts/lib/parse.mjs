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
};

const has = (text, words) => words.some((w) => new RegExp(`(^|[^a-zæøåäöü])${w}`, 'i').test(text));

export function detectOrigin(text) {
  for (const [code, names] of Object.entries(ORIGINS)) if (has(text, names)) return code;
  return null;
}

export function detectProcess(text) {
  if (has(text, ['anaerob', 'carbonic', 'ferment'])) return 'anaerobic';
  if (has(text, ['honey', 'pulped natural', 'semi-washed', 'semi washed'])) return 'honey';
  if (has(text, ['natural', 'unwashed', 'dry process', 'tørret', 'bærtørret', 'ungewaschen'])) return 'natural';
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

/** One product from a Shopify `products.json` feed -> offer, or null if it is not a green coffee we can place. */
export function shopifyProductToOffer(product, shop) {
  const tags = Array.isArray(product.tags) ? product.tags.join(' ') : (product.tags ?? '');
  const head = `${product.title} ${tags} ${product.product_type ?? ''}`;
  const body = String(product.body_html ?? '').replace(/<[^>]+>/g, ' ');
  const origin = detectOrigin(head) ?? detectOrigin(body);
  if (!origin) return null;

  const bySize = new Map();
  let inStock = false;
  for (const v of product.variants ?? []) {
    const kg = parseKg(v.title) ?? (v.grams > 0 ? v.grams / 1000 : null) ?? parseKg(product.title);
    const price = parseFloat(v.price);
    if (!kg || !(price > 0)) continue;
    if (v.available !== false) inStock = true;
    if (!bySize.has(kg) || price < bySize.get(kg)) bySize.set(kg, price);
  }
  if (!bySize.size) return null;

  const all = `${head} ${body}`;
  let process = detectProcess(head);
  if (process === 'other') process = detectProcess(body);
  return {
    id: `${shop.id}-${product.handle ?? product.id}`,
    shopId: shop.id,
    name: product.title,
    origin,
    process,
    species: has(all, ['robusta', 'canephora']) && !has(head, ['arabica']) ? 'robusta' : 'arabica',
    organic: has(head, ['organic', 'økolog', 'øko', 'bio', 'ekolog']),
    packs: [...bySize].map(([kg, price]) => ({ kg, price })).sort((a, b) => a.kg - b.kg),
    url: `${shop.url.replace(/\/$/, '')}/products/${product.handle}`,
    inStock,
  };
}

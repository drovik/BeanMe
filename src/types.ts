export type Process = 'washed' | 'natural' | 'honey' | 'anaerobic' | 'other';
export type Species = 'arabica' | 'robusta';

/** One purchasable bag size. Price is in the shop's currency, incl. VAT. */
export type Pack = { kg: number; price: number };

export type Offer = {
  id: string;
  shopId: string;
  name: string;
  /** ISO 3166-1 alpha-2 code of the origin country. */
  origin: string;
  region?: string;
  process: Process;
  species: Species;
  organic: boolean;
  packs: Pack[];
  url: string;
  inStock: boolean;
};

export type ShippingRule = {
  /** Destination country codes; '*' matches any country. */
  to: string[];
  /** Price per parcel up to maxKg, in the shop's currency. */
  tiers: { maxKg: number; price: number }[];
  /** Order subtotal (shop currency) from which shipping is free. */
  freeOver?: number;
  /** True when the price below the free-shipping limit is a guess, not read from the shop. */
  estimated?: boolean;
};

export type Shop = {
  id: string;
  name: string;
  country: string;
  url: string;
  currency: string;
  inEU: boolean;
  shipping: ShippingRule[];
};

export type Dataset = {
  demo: boolean;
  updated: string;
  /** DKK per one unit of the currency. */
  rates: Record<string, number>;
  shops: Shop[];
  offers: Offer[];
};

export type Filter = {
  origin: string; // '' = any
  process: Process | '';
  species: Species | '';
  organic: boolean;
};

export type BlendPart = Filter & { pct: number };

export type PlanRequest = {
  parts: BlendPart[];
  totalKg: number;
  dest: string;
  inStockOnly: boolean;
};

export type Line = {
  part: number;
  offer: Offer;
  picks: { kg: number; count: number; price: number }[];
  neededKg: number;
  boughtKg: number;
  /** DKK */
  cost: number;
};

export type ShopOrder = {
  shop: Shop;
  lines: Line[];
  weightKg: number;
  /** DKK */
  goods: number;
  /** DKK */
  shipping: number;
  shippingEstimated: boolean;
};

export type Plan = {
  orders: ShopOrder[];
  goods: number;
  shipping: number;
  total: number;
  perKg: number;
  boughtKg: number;
};

export type PlanResult = { plans: Plan[]; missing: number[] };

/** Lowest price per kg (shop currency) per offer over time: one [date, price] entry each time it changed. */
export type History = { since: string; prices: Record<string, [string, number][]> };

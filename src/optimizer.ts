import type {
  Dataset, Filter, Line, Offer, Pack, Plan, PlanRequest, PlanResult, Shop, ShopOrder,
} from './types';

const UNITS_PER_KG = 200; // work in 5 g steps, fine enough for pound-sized bags (227 g, 454 g)
const MAX_COMBINATIONS = 200_000;

/** Cheapest combination of bag sizes that gives at least `needKg`. */
export function cover(packs: Pack[], needKg: number) {
  const sizes = packs
    .map((p) => ({ ...p, u: Math.floor(p.kg * UNITS_PER_KG + 1e-6) })) // round down: never count a bag as heavier than it is
    .filter((p) => p.u > 0 && p.price > 0);
  if (!sizes.length || !(needKg > 0)) return null;

  const need = Math.max(1, Math.ceil(needKg * UNITS_PER_KG - 1e-9));
  const top = need + Math.max(...sizes.map((s) => s.u));
  const best = new Float64Array(top + 1).fill(Infinity);
  const via = new Int32Array(top + 1).fill(-1);
  best[0] = 0;
  for (let w = 1; w <= top; w++) {
    for (let i = 0; i < sizes.length; i++) {
      const s = sizes[i];
      if (w >= s.u && best[w - s.u] + s.price < best[w] - 1e-9) {
        best[w] = best[w - s.u] + s.price;
        via[w] = i;
      }
    }
  }
  let end = need;
  for (let w = need; w <= top; w++) if (best[w] < best[end] - 1e-9) end = w;
  if (!isFinite(best[end])) return null;

  const counts = new Map<number, number>();
  for (let w = end; w > 0; w -= sizes[via[w]].u) counts.set(via[w], (counts.get(via[w]) ?? 0) + 1);
  const picks = [...counts]
    .map(([i, count]) => ({ kg: sizes[i].kg, count, price: sizes[i].price }))
    .sort((a, b) => b.kg - a.kg);
  const kg = Math.round(picks.reduce((sum, p) => sum + p.kg * p.count, 0) * 1000) / 1000;
  return { cost: best[end], kg, picks };
}

const ruleFor = (shop: Shop, dest: string) =>
  shop.shipping.find((r) => r.to.includes(dest)) ?? shop.shipping.find((r) => r.to.includes('*'));

/** Shipping in the shop's currency, or null when the shop does not ship to `dest`. */
export function shippingCost(shop: Shop, dest: string, weightKg: number, subtotal: number) {
  const rule = ruleFor(shop, dest);
  if (!rule || !rule.tiers.length) return null;
  if (rule.freeOver != null && subtotal >= rule.freeOver) return 0;
  const tiers = [...rule.tiers].sort((a, b) => a.maxKg - b.maxKg);
  const last = tiers[tiers.length - 1];
  let cost = 0;
  let w = weightKg;
  // Heavier than the largest parcel: split into several parcels.
  while (w > last.maxKg + 1e-9) {
    cost += last.price;
    w -= last.maxKg;
  }
  if (w > 1e-9) cost += tiers.find((t) => w <= t.maxKg + 1e-9)!.price;
  return cost;
}

export function matches(offer: Offer, f: Filter) {
  return (
    (!f.origin || offer.origin === f.origin) &&
    (!f.process || offer.process === f.process) &&
    (!f.species || offer.species === f.species) &&
    (!f.organic || offer.organic)
  );
}

/**
 * Finds the cheapest way to buy the requested beans delivered to `req.dest`,
 * weighing bean prices against shipping from each shop involved.
 */
export function optimize(data: Dataset, req: PlanRequest): PlanResult {
  const shops = new Map(data.shops.map((s) => [s.id, s]));
  const rate = (s: Shop) => data.rates[s.currency] ?? 1;
  const delivers = (s: Shop) => shippingCost(s, req.dest, 1, 0) != null;
  const single = req.parts.length === 1;

  const all: Line[][] = req.parts.map((part, idx) => {
    const neededKg = (req.totalKg * part.pct) / 100;
    const lines: Line[] = [];
    for (const offer of data.offers) {
      const shop = shops.get(offer.shopId);
      if (!shop || !delivers(shop) || !matches(offer, part)) continue;
      if (req.inStockOnly && !offer.inStock) continue;
      const c = cover(offer.packs, neededKg);
      if (c) lines.push({ part: idx, offer, picks: c.picks, neededKg, boughtKg: c.kg, cost: c.cost * rate(shop) });
    }
    return lines.sort((a, b) => a.cost - b.cost);
  });

  const missing = all.flatMap((l, i) => (l.length ? [] : [i]));
  if (missing.length) return { plans: [], missing };

  // Keep the search small: at most `perShop` cheapest offers per shop for each part.
  const trim = (perShop: number, maxShops: number) =>
    all.map((lines) => {
      const seen = new Map<string, number>();
      return lines.filter((l) => {
        const n = seen.get(l.offer.shopId) ?? 0;
        if (n >= perShop || (n === 0 && seen.size >= maxShops)) return false;
        seen.set(l.offer.shopId, n + 1);
        return true;
      });
    });
  const size = (c: Line[][]) => c.reduce((n, l) => n * l.length, 1);
  let cands = single ? all : trim(2, Infinity);
  for (let maxShops = 12; size(cands) > MAX_COMBINATIONS && maxShops >= 1; maxShops--) {
    cands = trim(1, maxShops);
  }

  const best = new Map<string, Plan>();
  const chosen: Line[] = [];
  const visit = (i: number) => {
    if (i < cands.length) {
      for (const line of cands[i]) {
        chosen[i] = line;
        visit(i + 1);
      }
      return;
    }
    const plan = buildPlan(chosen, shops, data, req);
    const key = single
      ? chosen[0].offer.id
      : plan.orders.map((o) => o.shop.id).sort().join('+');
    const prev = best.get(key);
    if (!prev || plan.total < prev.total) best.set(key, plan);
  };
  visit(0);

  return { plans: [...best.values()].sort((a, b) => a.total - b.total), missing: [] };
}

function buildPlan(lines: Line[], shops: Map<string, Shop>, data: Dataset, req: PlanRequest): Plan {
  const byShop = new Map<string, Line[]>();
  for (const l of lines) {
    const list = byShop.get(l.offer.shopId);
    if (list) list.push(l);
    else byShop.set(l.offer.shopId, [l]);
  }
  const orders: ShopOrder[] = [...byShop].map(([id, ls]) => {
    const shop = shops.get(id)!;
    const r = data.rates[shop.currency] ?? 1;
    const goods = ls.reduce((s, l) => s + l.cost, 0);
    const weightKg = ls.reduce((s, l) => s + l.boughtKg, 0);
    const shipping = (shippingCost(shop, req.dest, weightKg, goods / r) ?? 0) * r;
    const shippingEstimated = shipping > 0 && !!ruleFor(shop, req.dest)?.estimated;
    return { shop, lines: [...ls], weightKg, goods, shipping, shippingEstimated };
  });
  const goods = orders.reduce((s, o) => s + o.goods, 0);
  const shipping = orders.reduce((s, o) => s + o.shipping, 0);
  return {
    orders,
    goods,
    shipping,
    total: goods + shipping,
    perKg: (goods + shipping) / req.totalKg,
    boughtKg: orders.reduce((s, o) => s + o.weightKg, 0),
  };
}

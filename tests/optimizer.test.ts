import { describe, expect, it } from 'vitest';
import { cover, optimize, shippingCost } from '../src/optimizer';
import type { Dataset, Offer, Shop } from '../src/types';

const shop = (id: string, over: Partial<Shop> = {}): Shop => ({
  id, name: id, country: 'DK', url: '', currency: 'DKK', inEU: true,
  shipping: [{ to: ['DK'], tiers: [{ maxKg: 5, price: 50 }, { maxKg: 20, price: 80 }] }],
  ...over,
});
const offer = (id: string, shopId: string, origin: string, perKg: number, over: Partial<Offer> = {}): Offer => ({
  id, shopId, name: id, origin, process: 'washed', species: 'arabica', organic: false,
  packs: [{ kg: 1, price: perKg }], url: '', inStock: true, ...over,
});
const part = (origin: string, pct: number) => ({ origin, process: '' as const, species: '' as const, organic: false, pct });

describe('cover', () => {
  it('picks the cheapest mix of bag sizes', () => {
    const c = cover([{ kg: 1, price: 100 }, { kg: 5, price: 450 }], 7)!;
    expect(c.cost).toBe(650);
    expect(c.picks).toEqual([{ kg: 5, count: 1, price: 450 }, { kg: 1, count: 2, price: 100 }]);
  });
  it('overbuys when a bigger bag is cheaper', () => {
    const c = cover([{ kg: 1, price: 100 }, { kg: 5, price: 380 }], 4)!;
    expect(c).toMatchObject({ cost: 380, kg: 5 });
  });
  it('handles fractional needs', () => {
    expect(cover([{ kg: 0.5, price: 60 }], 0.7)).toMatchObject({ cost: 120, kg: 1 });
  });

  it('handles pound-sized bags without overstating their weight', () => {
    const c = cover([{ kg: 0.227, price: 12 }, { kg: 2.27, price: 95 }], 7)!;
    expect(c.kg).toBeGreaterThanOrEqual(7);
    expect(c.picks).toEqual([{ kg: 2.27, count: 3, price: 95 }, { kg: 0.227, count: 1, price: 12 }]);
    expect(c.cost).toBe(297);
  });
});

describe('shippingCost', () => {
  const s = shop('a', { shipping: [{ to: ['DK'], tiers: [{ maxKg: 5, price: 50 }, { maxKg: 20, price: 80 }], freeOver: 1000 }] });
  it('uses weight tiers, free shipping and parcel splitting', () => {
    expect(shippingCost(s, 'DK', 3, 100)).toBe(50);
    expect(shippingCost(s, 'DK', 12, 100)).toBe(80);
    expect(shippingCost(s, 'DK', 23, 100)).toBe(130);
    expect(shippingCost(s, 'DK', 3, 1000)).toBe(0);
    expect(shippingCost(s, 'SE', 3, 100)).toBeNull();
  });
});

describe('optimize', () => {
  const base = { demo: true, updated: '', rates: { DKK: 1, EUR: 7.5 } };

  it('prefers one shop when shipping outweighs a cheaper bean', () => {
    const data: Dataset = {
      ...base,
      shops: [shop('a'), shop('b')],
      offers: [offer('a-co', 'a', 'CO', 100), offer('a-br', 'a', 'BR', 90), offer('b-br', 'b', 'BR', 80)],
    };
    const { plans } = optimize(data, { parts: [part('CO', 70), part('BR', 30)], totalKg: 2, dest: 'DK', inStockOnly: true });
    // one shop: 2*100 + 1*90 + 50 = 340; two shops: 200 + 80 + 100 = 380
    expect(plans[0].total).toBe(340);
    expect(plans[0].orders).toHaveLength(1);
    expect(plans[1].total).toBe(380);
  });

  it('splits across shops when the saving beats the extra shipping', () => {
    const data: Dataset = {
      ...base,
      shops: [shop('a'), shop('b')],
      offers: [offer('a-co', 'a', 'CO', 100), offer('a-br', 'a', 'BR', 90), offer('b-br', 'b', 'BR', 60)],
    };
    const { plans } = optimize(data, { parts: [part('CO', 70), part('BR', 30)], totalKg: 20, dest: 'DK', inStockOnly: true });
    // one shop: 1400 + 540 + 80 = 2020; two shops: 1400 + 80 + 360 + 80 = 1920
    expect(plans[0].total).toBe(1920);
    expect(plans[0].orders).toHaveLength(2);
  });

  it('converts currencies, skips shops that do not deliver and reports missing parts', () => {
    const data: Dataset = {
      ...base,
      shops: [
        shop('de', { currency: 'EUR', shipping: [{ to: ['DK'], tiers: [{ maxKg: 30, price: 10 }] }] }),
        shop('se', { shipping: [{ to: ['SE'], tiers: [{ maxKg: 30, price: 1 }] }] }),
      ],
      offers: [offer('de-co', 'de', 'CO', 10), offer('se-co', 'se', 'CO', 1), offer('de-ke', 'de', 'KE', 10, { inStock: false })],
    };
    const ok = optimize(data, { parts: [part('CO', 100)], totalKg: 2, dest: 'DK', inStockOnly: true });
    expect(ok.plans).toHaveLength(1);
    expect(ok.plans[0].total).toBeCloseTo((20 + 10) * 7.5);
    const miss = optimize(data, { parts: [part('CO', 50), part('KE', 50)], totalKg: 2, dest: 'DK', inStockOnly: true });
    expect(miss).toEqual({ plans: [], missing: [1] });
  });
});

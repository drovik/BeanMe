import { describe, expect, it } from 'vitest';
import { detectOrigin, detectProcess, parseKg, shopifyProductToOffer } from '../scripts/lib/parse.mjs';

describe('parse helpers', () => {
  it('detects origin, process and weight', () => {
    expect(detectOrigin('Colombia Huila Supremo')).toBe('CO');
    expect(detectOrigin('Äthiopien Sidamo')).toBe('ET');
    expect(detectOrigin('Filter paper')).toBeNull();
    expect(detectProcess('Brasil Cerrado Natural')).toBe('natural');
    expect(detectProcess('Kenya AA vasket')).toBe('washed');
    expect(parseKg('2,5 kg')).toBe(2.5);
    expect(parseKg('500g')).toBe(0.5);
  });

  it('maps a Shopify product to an offer', () => {
    const offer = shopifyProductToOffer(
      {
        id: 1, handle: 'brazil-santos', title: 'Brazil Santos – Natural (organic)', tags: ['green'], body_html: '<p>Nutty</p>',
        variants: [
          { title: '1 kg', price: '89.00', grams: 1000, available: true },
          { title: '5 kg', price: '399.00', grams: 5000, available: false },
          { title: 'Default', price: '0.00', grams: 0 },
        ],
      },
      { id: 's', url: 'https://shop.example/' },
    );
    expect(offer).toMatchObject({
      id: 's-brazil-santos', origin: 'BR', process: 'natural', species: 'arabica', organic: true, inStock: true,
      packs: [{ kg: 1, price: 89 }, { kg: 5, price: 399 }],
      url: 'https://shop.example/products/brazil-santos',
    });
    expect(shopifyProductToOffer({ title: 'Gift card', variants: [] }, { id: 's', url: 'x' })).toBeNull();
  });
});

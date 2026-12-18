import { describe, expect, it } from 'vitest';
import { cremashopCardsToOffers, detectOrigin, detectProcess, parseKg, shopifyProductToOffer } from '../scripts/lib/parse.mjs';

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
      packs: [{ kg: 1, price: 89 }],
      url: 'https://shop.example/products/brazil-santos',
    });
    expect(shopifyProductToOffer({ title: 'Gift card', variants: [] }, { id: 's', url: 'x' })).toBeNull();
  });

  it('uses the collection country and ignores countries mentioned in the description', () => {
    const product = {
      handle: 'finca-x', title: 'Finca X Naturlig', body_html: 'Tastes like a Kenya.',
      variants: [{ title: '1kg', price: '120.00', available: false }],
    };
    const shop = { id: 's', url: 'https://shop.example', originCollections: '^from-(.+)$', exclude: 'sample' };
    expect(shopifyProductToOffer(product, shop)).toBeNull();
    expect(shopifyProductToOffer(product, shop, 'PE')).toMatchObject({
      origin: 'PE', process: 'natural', inStock: false, packs: [{ kg: 1, price: 120 }],
    });
    expect(shopifyProductToOffer({ ...product, title: 'Peru sample' }, shop, 'PE')).toBeNull();
  });

  it('reads Cremashop product cards', () => {
    const html = `<div class="card product-card h-100">
      <h4 class="product-title"><a class="stretched-link"
         href="/da/products/crema/green-beans/brazil-santos/1121" >Brazil Santos 1 kg Green Coffee Beans</a></h4>
      <div class="product-price"> <span>1.234,50 DKK</span> <span class="d-block">234,00 DKK / kg</span></div></div>
      <div class="card product-card h-100"><a class="stretched-link" href="/da/x/9">Kaffekværn</a>
      <div class="product-price"><span>99,00 DKK</span></div></div>`;
    expect(cremashopCardsToOffers(html, { id: 'crema', url: 'https://www.cremashop.dk' })).toEqual([
      {
        id: 'crema-1121', shopId: 'crema', name: 'Brazil Santos 1 kg Green Coffee Beans', origin: 'BR', process: 'other',
        species: 'arabica', organic: false, packs: [{ kg: 1, price: 1234.5 }],
        url: 'https://www.cremashop.dk/da/products/crema/green-beans/brazil-santos/1121', inStock: true,
      },
    ]);
  });
});

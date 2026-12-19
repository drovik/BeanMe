import { describe, expect, it } from 'vitest';
import {
  accumoloListing, cremashopCardsToOffers, detectOrigin, jsonLdProductToOffer, magentoGraphqlToOffers, detectProcess, isotopeListToOffers, magentoListToOffers, mergeSizes, parseKg, shopifyProductToOffer,
  shopware5ListToOffers, shopwareListing, shopwareProductPage, woocommerceProductToOffer,
} from '../scripts/lib/parse.mjs';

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

  it('maps a WooCommerce Store API product to an offer', () => {
    const product = {
      id: 7, slug: 'peru-oeko', type: 'simple', name: 'Peru Øko Specialty Coffee &#8211; Rå/grøn kaffe 1000 g',
      permalink: 'https://woo.example/vare/peru-oeko/', weight: '0.0', is_in_stock: false,
      prices: { price: '24900', currency_minor_unit: 2 },
    };
    expect(woocommerceProductToOffer(product, { id: 'w' })).toEqual({
      id: 'w-peru-oeko', shopId: 'w', name: 'Peru Øko Specialty Coffee – Rå/grøn kaffe 1000 g', origin: 'PE',
      process: 'other', species: 'arabica', organic: true, packs: [{ kg: 1, price: 249 }],
      url: 'https://woo.example/vare/peru-oeko/', inStock: false,
    });
    const byWeight = woocommerceProductToOffer({ ...product, name: 'Brasil Fazenda', weight: '500' }, { id: 'w' });
    expect(byWeight?.packs).toEqual([{ kg: 0.5, price: 249 }]);
    expect(woocommerceProductToOffer({ ...product, name: 'Espressoblend' }, { id: 'w' })).toBeNull();
  });

  it('merges products that only differ in bag size', () => {
    const o = (name: string, kg: number, price: number, inStock = true) => ({
      id: name, shopId: 's', name, origin: 'KE', packs: [{ kg, price }], url: name, inStock,
    });
    const merged = mergeSizes([o('Kenya AA 2kg', 2, 398), o('Kenya AA 1kg', 1, 200), o('Kenya AA 4kg', 4, 790, false), o('Peru 1kg', 1, 165)]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ name: 'Kenya AA', inStock: true, packs: [{ kg: 1, price: 200 }, { kg: 2, price: 398 }] });
  });

  it('reads country and process from WooCommerce attributes before the title', () => {
    const offer = woocommerceProductToOffer(
      {
        slug: 'x', type: 'simple', name: 'Ethiopian variety / Washed', permalink: 'u', weight: '1',
        prices: { price: '2360', currency_minor_unit: 2 },
        attributes: [{ name: 'Country of origin', terms: [{ name: 'Guatemala' }] }, { name: 'process', terms: [{ name: 'Honey' }] }],
      },
      { id: 'w', exclude: 'sample' },
    );
    expect(offer).toMatchObject({ origin: 'GT', process: 'honey', packs: [{ kg: 1, price: 23.6 }] });
    expect(woocommerceProductToOffer({ type: 'simple', name: 'Sample – Peru (50g)' }, { id: 'w', exclude: 'sample' })).toBeNull();
  });

  it('reads Magento category tiles', () => {
    const html = `<li class="item product-item-info product-item"><button class="action tocart"></button>
      <a class="product-item-link" href="https://m.example/ethiopie-yirgacheffe-1-kilo">Ethiopie Arabica Yirgacheffe - ongebrande koffiebonen - 1 kilo</a>
      <div class="price-box" data-price-amount="22.64"></div></li>`;
    expect(magentoListToOffers(html, { id: 'm' })).toMatchObject([
      { id: 'm-ethiopie-yirgacheffe-1-kilo', origin: 'ET', packs: [{ kg: 1, price: 22.64 }], inStock: true },
    ]);
  });

  it('reads Shopware listings and product pages', () => {
    const tile = `<div class="card product-box box-standard" data-product-information="{&quot;id&quot;:&quot;1&quot;,&quot;name&quot;:&quot;Honduras Cop\\u00e1n&quot;}">
      <a href="https://s.example/en/honduras/" class="product-name">x</a></div>`;
    expect(shopwareListing(tile)).toEqual([{ name: 'Honduras Copán', url: 'https://s.example/en/honduras/' }]);
    const page = `<meta property="product:price:amount"
          content="22.9"> <div data-variant-switch-options="{&quot;url&quot;:&quot;https:\\/\\/s.example\\/switch&quot;}"></div>
      <input type="radio" name="aa" value="b1" class="product-detail-configurator-option-input is-combinable btn-check" checked="checked"> <label for="x"> 1kg </label>
      <input type="radio" name="aa" value="b2" class="product-detail-configurator-option-input btn-check"> <label for="y"><span>5kg</span></label>`;
    expect(shopwareProductPage(page)).toEqual({
      tiers: [],
      inStock: true,
      price: 22.9,
      switchUrl: 'https://s.example/switch',
      options: [
        { group: 'aa', id: 'b1', kg: 1, available: true, selected: true },
        { group: 'aa', id: 'b2', kg: 5, available: false, selected: false },
      ],
    });
  });

  it('reads the sizes of a variable WooCommerce product', () => {
    const size = (variation: string, price: string, is_in_stock = true) => ({ variation, prices: { price, currency_minor_unit: 2 }, is_in_stock });
    const offer = woocommerceProductToOffer(
      { id: 5, slug: 'brazilie', type: 'variable', name: 'Brazili&euml; Arabica Natural', permalink: 'https://s.example/brazilie/', prices: { price: '1650' } },
      { id: 's' },
      [size('Gewicht (in kilogram): 5kg', '7838'), size('Gewicht (in kilogram): 1', '1650'), size('Gewicht (in kilogram): 20 kilo', '28050', false)],
    );
    expect(offer).toMatchObject({ origin: 'BR', process: 'natural', inStock: true, packs: [{ kg: 1, price: 16.5 }, { kg: 5, price: 78.38 }] });
  });

  it('reads quantity discounts from a Shopware product page', () => {
    const row = (qty: number, price: number) =>
      `<tr><th><meta itemprop="priceCurrency" content="EUR"> <meta itemprop="price" content="${price}" /> Vanaf <span class="product-block-prices-quantity">${qty}</span></th></tr>`;
    const page = shopwareProductPage(`${row(1, 15.5)}${row(3, 15)}<link itemprop="availability" href="http://schema.org/InStock"/>`);
    expect(page.tiers).toEqual([{ qty: 1, price: 15.5 }, { qty: 3, price: 15 }]);
    expect(page.inStock).toBe(true);
  });

  it('reads Shopware 5 category tiles', () => {
    const html = `<div class="product--box"><a class="box-custom--info" href="https://s.example/rohkaffee/12/kolumbien-huila?c=5">
      <span class="info--name">KOLUMBIEN - Huila, gewaschen</span><span class="info--price">1.021,40 &euro; *</span></a></div>
      <div class="product--box"><a class="box-custom--info" href="https://s.example/x"><span class="info--name">Röstbeutel</span><span class="info--price">3,00</span></a></div>`;
    expect(shopware5ListToOffers(html, { id: 's', packKg: 1 })).toEqual([
      expect.objectContaining({ id: 's-kolumbien-huila', origin: 'CO', process: 'washed', packs: [{ kg: 1, price: 1021.4 }], url: 'https://s.example/rohkaffee/12/kolumbien-huila' }),
    ]);
  });

  it('reads Contao Isotope product lists', () => {
    const html = `<form action="x" data-details="rohkaffee/yemen-mocca.html?x=1" data-name="Rohkaffee Yemen Mocca">
      <div>Aufbereitung: ungewaschen</div><div class="baseprice">(29,00 € /kg)</div><button class="add_to_cart">Kaufen</button></form>`;
    expect(isotopeListToOffers(html, { id: 's', url: 'https://s.example/' })).toEqual([
      expect.objectContaining({ id: 's-yemen-mocca', origin: 'YE', process: 'natural', packs: [{ kg: 1, price: 29 }], url: 'https://s.example/rohkaffee/yemen-mocca.html', inStock: true }),
    ]);
  });

  it('reads sizes and quantity discounts from schema.org product data', () => {
    const offer = (min: number, price: number) => ({ availability: 'https://schema.org/InStock', eligibleQuantity: { minValue: min }, price });
    const data = {
      '@type': 'ProductGroup',
      hasVariant: [{ name: 'Rwanda - Women\'s Coffee – rå bønner - 1000g, Rå bønner', offers: { offers: [offer(1, 151), offer(2, 143), offer(5, 136)] } }],
    };
    const html = `<a class="item item-card x"><a href="/raa/rwanda/">x</a><script type="application/ld+json">${JSON.stringify(data)}</script>`;
    expect(accumoloListing('<div class="item item-card x"><div><a href="/raa/rwanda/" class="r">', 'https://s.example')).toEqual(['https://s.example/raa/rwanda/']);
    expect(jsonLdProductToOffer(html, { id: 's' }, 'https://s.example/raa/rwanda/?options=1')).toMatchObject({
      id: 's-rwanda', name: "Rwanda - Women's Coffee", origin: 'RW', inStock: true, url: 'https://s.example/raa/rwanda/',
      packs: [{ kg: 1, price: 151 }, { kg: 2, price: 286 }, { kg: 5, price: 680 }],
    });
  });

  it('merges Magento GraphQL products that are sizes of the same coffee', () => {
    const item = (name: string, value: number, stock = 'IN_STOCK') => ({ name, url_key: name.length.toString(), stock_status: stock, price_range: { minimum_price: { final_price: { value } } } });
    const offers = magentoGraphqlToOffers(
      [item('Etiopien, Sidamo Økologisk, Grønne Bønner 10 kg', 1215.000001), item('Etiopien Sidamo Økologisk, Grønne Bønner 1000 g', 135.000001), item('Super Crema, Grønne Bønner 1000 g', 120)],
      { id: 's', url: 'https://s.example' },
    );
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ name: 'Etiopien Sidamo Økologisk', origin: 'ET', organic: true, packs: [{ kg: 1, price: 135 }, { kg: 10, price: 1215 }] });
  });
});

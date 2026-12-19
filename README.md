# BeanMe

PWA der finder grønne (rå) kaffebønner til den bedste pris – inkl. fragt til dit land.

- **Enkelt bønne:** vælg land, proces, art og evt. økologisk.
- **Min blanding:** f.eks. 70 % Colombia + 30 % Brasilien. BeanMe regner ud, om det bedst kan betale sig
  at købe alt ét sted eller dele ordren mellem flere butikker, når fragten tælles med.
- Vælger selv den billigste kombination af posestørrelser (f.eks. 1 × 5 kg + 2 × 1 kg).
- Kan installeres på telefonen og virker offline med de senest hentede priser.

## Kom i gang

```bash
npm install
npm run dev        # udviklingsserver
npm test           # tests af prisberegning og butiks-parser
npm run build      # produktion i dist/
```

## Prisdata

Appen læser `public/data/offers.json`, som skrives af `npm run data:update` ud fra butikkerne i
`scripts/shops.config.json`. Lige nu hentes 22 butikker i Danmark, resten af EU, USA og Canada; status og flere kandidater står i
[docs/butikker.md](docs/butikker.md).

Understøttede butikstyper:

- `shopify` – læser butikkens offentlige `products.json`. Med `originCollections` (et regex for butikkens
  lande-kollektioner) bestemmes oprindelseslandet ud fra kollektionen i stedet for at gætte ud fra teksten.
- `woocommerce` – læser WooCommerce-butikkers offentlige produkt-feed for én kategori, også varer med flere størrelser.
- `shopware` – læser en Shopware-kategoriside og slår hver posestørrelse (eller mængderabat) op på produktsiden.
- `magento`, `cremashop`, `shopware5`, `isotope` – læser produktkortene på en kategoriside.
- `accumolo` – læser en kategoriside og produktsidernes schema.org-data (størrelser og mængderabat).
- `magento-graphql` – læser Magento-butikkers offentlige GraphQL-adgang for én kategori.

`npm run data:update -- <butik-id> …` henter kun de nævnte butikker og beholder resten.

Fragtpriser skrives ind pr. butik (pris pr. pakke op til `maxKg`, evt. `freeOver`, i butikkens valuta).
`"estimated": true` markerer en fragtpris, som er anslået og vises sådan i appen.
Valutakurser (`rates`, DKK pr. enhed) står i samme fil og er vejledende.

Hver kørsel opdaterer også `public/data/history.json`: laveste kilopris pr. bønne med en ny linje, hver gang
prisen ændrer sig. Den daglige GitHub-kørsel gemmer både priser og historik tilbage i `main`, så historikken
ligger i Git. Appen viser ændringerne under «Prisændringer» og ved de enkelte bønner.

Appen findes på dansk, engelsk og tysk (`src/i18n.tsx`). Sprog, leveringsland, valuta og gemte blandinger
gemmes kun i brugerens browser.

`npm run data:demo` skriver i stedet opdigtede demodata, og appen viser så et banner om det.

## Udgivelse

`.github/workflows/deploy.yml` bygger og udgiver til GitHub Pages ved push til `main` og én gang i døgnet,
hvor priserne også opdateres. Kræver at Pages er slået til med "GitHub Actions" som kilde.

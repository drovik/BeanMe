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

Appen læser `public/data/offers.json`. Lige nu indeholder filen **opdigtede demodata**
(`npm run data:demo`), og appen viser et banner om det.

Rigtige priser hentes med `npm run data:update`, som læser butikkerne i `scripts/shops.config.json`.
Shopify-butikker understøttes (via deres offentlige `products.json`). Eksempel på en butik:

```json
{
  "id": "minbutik", "name": "Min Butik", "country": "DK", "currency": "DKK", "inEU": true,
  "url": "https://butik.example", "platform": "shopify", "collection": "raakaffe",
  "shipping": [{ "to": ["DK"], "tiers": [{ "maxKg": 5, "price": 49 }, { "maxKg": 20, "price": 79 }], "freeOver": 800 }]
}
```

Fragtpriser skrives ind pr. butik (pris pr. pakke op til `maxKg`, i butikkens valuta).
Valutakurser (`rates`, DKK pr. enhed) står i samme fil og er vejledende.

## Udgivelse

`.github/workflows/deploy.yml` bygger og udgiver til GitHub Pages ved push til `main` og én gang i døgnet,
hvor priserne også opdateres. Kræver at Pages er slået til med "GitHub Actions" som kilde.

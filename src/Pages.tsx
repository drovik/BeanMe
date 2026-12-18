import { countryName, flag } from './format';
import type { Dataset, Process, Shop } from './types';

export const PAGES = [
  { id: '', label: 'Find bønner' },
  { id: 'processer', label: 'Processer forklaret' },
  { id: 'butikker', label: 'Butikker' },
  { id: 'beregning', label: 'Sådan regner BeanMe' },
] as const;
export type PageId = (typeof PAGES)[number]['id'];

const PROCESSES: { id: Process; name: string; how: string; taste: string; roast: string }[] = [
  {
    id: 'washed',
    name: 'Vasket',
    how: 'Frugtkødet fjernes fra bærret, bønnerne gærer kort i vand, så det klæbrige lag løsner sig, og de vaskes rene, før de tørres.',
    taste: 'Ren og klar kop med tydelig syre. Bønnens sort og voksested træder mest frem.',
    roast: 'Opfører sig forudsigeligt i risteren og giver forholdsvis lidt avner.',
  },
  {
    id: 'natural',
    name: 'Natural (bærtørret)',
    how: 'Hele bærret tørres i solen med bønnen indeni, og den tørre skal fjernes til sidst.',
    taste: 'Mere krop og sødme, ofte tydelig frugt som bær eller tørret frugt.',
    roast: 'Giver flere avner og tager hurtigere farve, så hold øje med varmen sidst i ristningen.',
  },
  {
    id: 'honey',
    name: 'Honey (pulped natural)',
    how: 'Skallen fjernes, men noget af det søde, klæbrige lag bliver siddende på bønnen, mens den tørrer. Der er ingen honning i.',
    taste: 'Ligger mellem vasket og natural: sødme og rund krop, men renere end en natural.',
    roast: 'Ristes omtrent som en natural, blot lidt mindre følsom.',
  },
  {
    id: 'anaerobic',
    name: 'Anaerob og andre gæringer',
    how: 'Bær eller bønner gærer i lukkede tanke uden ilt, nogle gange med tilsat kulsyre (carbonic maceration) eller frugt (co-fermentering).',
    taste: 'Kraftige og usædvanlige smage – tropisk frugt, vin, krydderi. Meget forskellig fra lot til lot.',
    roast: 'Typisk dyrere små partier. Mange rister dem lyst for at bevare det særlige.',
  },
  {
    id: 'other',
    name: 'Andet',
    how: 'Bruges, når butikken ikke oplyser processen i varens navn eller kategori, og for særlige metoder som wet-hulled (Sumatra) og monsooned (Indien).',
    taste: 'Kan være hvad som helst – se butikkens beskrivelse af den enkelte kaffe.',
    roast: '',
  },
];

export function ProcessPage() {
  return (
    <>
      <section className="card">
        <h2 className="first">Processer forklaret</h2>
        <p className="muted">
          Processen er måden, kaffebærret bliver til en tør, grøn bønne på. Den betyder meget for smagen – og lidt
          for, hvordan bønnen opfører sig, når du rister den.
        </p>
      </section>
      {PROCESSES.map((p) => (
        <section className="card info" key={p.id}>
          <h3>{p.name}</h3>
          <p>{p.how}</p>
          <p>
            <strong>Smag:</strong> {p.taste}
          </p>
          {p.roast && (
            <p>
              <strong>Ristning:</strong> {p.roast}
            </p>
          )}
        </section>
      ))}
      <section className="card info">
        <h3>Arabica og robusta</h3>
        <p>
          Arabica er den mest udbredte art blandt specialkaffe: mere syre, sødme og aroma. Robusta har mere koffein,
          mere bitterhed og krop og giver tyk crema – derfor bruges den ofte som en mindre del af en espressoblanding.
        </p>
      </section>
    </>
  );
}

function shippingText(shop: Shop, dest: string, money: (amount: number, currency: string) => string) {
  const rule = shop.shipping.find((r) => r.to.includes(dest)) ?? shop.shipping.find((r) => r.to.includes('*'));
  if (!rule) return null;
  const prices = rule.tiers.map((t) => t.price);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const price = low === high ? money(low, shop.currency) : `${money(low, shop.currency)}–${money(high, shop.currency)} efter vægt`;
  return `${rule.estimated ? 'ca. ' : ''}${price}${rule.freeOver ? `, gratis over ${money(rule.freeOver, shop.currency)}` : ''}`;
}

export function ShopsPage({ data, dest }: { data: Dataset; dest: string }) {
  const money = (amount: number, currency: string) =>
    new Intl.NumberFormat('da-DK', { style: 'currency', currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  const rows = data.shops
    .map((shop) => {
      const offers = data.offers.filter((o) => o.shopId === shop.id);
      return { shop, count: offers.length, inStock: offers.filter((o) => o.inStock).length, shipping: shippingText(shop, dest, money) };
    })
    .sort((a, b) => Number(!a.shipping) - Number(!b.shipping) || b.inStock - a.inStock);
  const reachable = rows.filter((r) => r.shipping).length;
  return (
    <>
      <section className="card">
        <h2 className="first">Butikker</h2>
        <p className="muted">
          BeanMe henter priser fra {rows.length} butikker. {reachable} af dem sender til {countryName(dest)} – skift
          leveringsland under «Find bønner».
        </p>
      </section>
      {rows.map(({ shop, count, inStock, shipping }) => (
        <section className={`card info shop${shipping ? '' : ' off'}`} key={shop.id}>
          <h3>
            {flag(shop.country)}{' '}
            <a href={shop.url} target="_blank" rel="noreferrer">
              {shop.name}
            </a>
          </h3>
          <p>
            {countryName(shop.country)} · {count} bønner, {inStock} på lager · priser i {shop.currency}
          </p>
          <p>
            <strong>Fragt til {countryName(dest)}:</strong> {shipping ?? 'sender ikke hertil'}
          </p>
        </section>
      ))}
    </>
  );
}

export function HowPage({ data }: { data: Dataset }) {
  return (
    <>
      <section className="card">
        <h2 className="first">Sådan regner BeanMe</h2>
        <p className="muted">Kort om, hvad tallene dækker – og hvad de ikke gør.</p>
      </section>
      <section className="card info">
        <h3>Prisen</h3>
        <p>
          For hver bønne i din blanding finder BeanMe den billigste kombination af posestørrelser, der giver mindst den
          mængde, du skal bruge. Derefter sammenlignes det at købe alt ét sted med at dele ordren mellem flere
          butikker – med fragten lagt oveni hver ordre.
        </p>
        <p>Koffeinfri kaffe er taget ud, så den ikke vælges som billigste bønne fra et land.</p>
      </section>
      <section className="card info">
        <h3>Fragt, told og valuta</h3>
        <p>
          Fragtpriserne er lagt ind pr. butik og leveringsland. Står der «anslået», oplyser butikken først prisen ved
          kassen, og tallet er et skøn.
        </p>
        <p>
          Sendes en pakke over EU's ydre grænse, kan told, moms og gebyr komme oveni – det er ikke regnet med. Beløb i
          andre valutaer er omregnet med vejledende kurser.
        </p>
      </section>
      <section className="card info">
        <h3>Data</h3>
        <p>
          Priserne hentes automatisk fra butikkernes egne sider én gang i døgnet, senest{' '}
          {new Date(data.updated).toLocaleDateString('da-DK')}. Land og proces læses fra varens navn og kategori, så
          enkelte varer kan være placeret forkert. Tjek altid pris og lager hos butikken, før du bestiller.
        </p>
      </section>
    </>
  );
}

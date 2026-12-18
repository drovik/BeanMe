import { countryName, flag, shortDate } from './format';
import { LOCALE, useT, type Lang } from './i18n';
import type { Dataset, History, Process, Shop } from './types';

export const PAGES = ['', 'blandinger', 'lande', 'processer', 'butikker', 'priser', 'beregning', 'indstillinger'] as const;
export type PageId = (typeof PAGES)[number];

type Text = Record<Lang, string>;
const tx = (da: string, en: string, de: string): Text => ({ da, en, de });

const PROCESS_INFO: { id: Process; name: Text; how: Text; taste: Text; roast?: Text }[] = [
  {
    id: 'washed',
    name: tx('Vasket', 'Washed', 'Gewaschen'),
    how: tx(
      'Frugtkødet fjernes fra bærret, bønnerne gærer kort i vand, så det klæbrige lag løsner sig, og de vaskes rene, før de tørres.',
      'The fruit is removed from the cherry, the beans ferment briefly in water so the sticky layer loosens, and they are washed clean before drying.',
      'Das Fruchtfleisch wird entfernt, die Bohnen fermentieren kurz in Wasser, bis sich die klebrige Schicht löst, und werden vor dem Trocknen sauber gewaschen.',
    ),
    taste: tx(
      'Ren og klar kop med tydelig syre. Bønnens sort og voksested træder mest frem.',
      'Clean, clear cup with distinct acidity. Variety and growing place show most clearly.',
      'Saubere, klare Tasse mit deutlicher Säure. Varietät und Anbaugebiet treten am stärksten hervor.',
    ),
    roast: tx(
      'Opfører sig forudsigeligt i risteren og giver forholdsvis lidt avner.',
      'Behaves predictably in the roaster and sheds relatively little chaff.',
      'Verhält sich im Röster berechenbar und gibt vergleichsweise wenig Silberhäutchen ab.',
    ),
  },
  {
    id: 'natural',
    name: tx('Natural (bærtørret)', 'Natural (dry process)', 'Natural (trocken aufbereitet)'),
    how: tx(
      'Hele bærret tørres i solen med bønnen indeni, og den tørre skal fjernes til sidst.',
      'The whole cherry is dried in the sun with the bean inside, and the dry husk is removed at the end.',
      'Die ganze Kirsche trocknet mit der Bohne in der Sonne, die trockene Hülle wird am Ende entfernt.',
    ),
    taste: tx(
      'Mere krop og sødme, ofte tydelig frugt som bær eller tørret frugt.',
      'More body and sweetness, often distinct fruit such as berries or dried fruit.',
      'Mehr Körper und Süße, oft deutliche Frucht wie Beeren oder Trockenfrüchte.',
    ),
    roast: tx(
      'Giver flere avner og tager hurtigere farve, så hold øje med varmen sidst i ristningen.',
      'Sheds more chaff and colours faster, so watch the heat towards the end of the roast.',
      'Gibt mehr Silberhäutchen ab und nimmt schneller Farbe an – gegen Ende der Röstung die Hitze im Blick behalten.',
    ),
  },
  {
    id: 'honey',
    name: tx('Honey (pulped natural)', 'Honey (pulped natural)', 'Honey (pulped natural)'),
    how: tx(
      'Skallen fjernes, men noget af det søde, klæbrige lag bliver siddende på bønnen, mens den tørrer. Der er ingen honning i.',
      'The skin is removed, but some of the sweet, sticky layer stays on the bean while it dries. No honey is involved.',
      'Die Schale wird entfernt, ein Teil der süßen, klebrigen Schicht bleibt beim Trocknen an der Bohne. Honig ist nicht im Spiel.',
    ),
    taste: tx(
      'Ligger mellem vasket og natural: sødme og rund krop, men renere end en natural.',
      'Sits between washed and natural: sweetness and round body, but cleaner than a natural.',
      'Liegt zwischen gewaschen und natural: Süße und runder Körper, aber sauberer als ein Natural.',
    ),
    roast: tx(
      'Ristes omtrent som en natural, blot lidt mindre følsom.',
      'Roasts much like a natural, only a little less sensitive.',
      'Röstet sich ähnlich wie ein Natural, nur etwas weniger empfindlich.',
    ),
  },
  {
    id: 'anaerobic',
    name: tx('Anaerob og andre gæringer', 'Anaerobic and other fermentations', 'Anaerob und andere Fermentationen'),
    how: tx(
      'Bær eller bønner gærer i lukkede tanke uden ilt, nogle gange med tilsat kulsyre (carbonic maceration) eller frugt (co-fermentering).',
      'Cherries or beans ferment in sealed tanks without oxygen, sometimes with added CO₂ (carbonic maceration) or fruit (co-fermentation).',
      'Kirschen oder Bohnen fermentieren in geschlossenen Tanks ohne Sauerstoff, teils mit zugesetztem CO₂ (Carbonic Maceration) oder Frucht (Co-Fermentation).',
    ),
    taste: tx(
      'Kraftige og usædvanlige smage – tropisk frugt, vin, krydderi. Meget forskellig fra parti til parti.',
      'Intense and unusual flavours – tropical fruit, wine, spice. Very different from lot to lot.',
      'Intensive, ungewöhnliche Aromen – tropische Früchte, Wein, Gewürze. Von Partie zu Partie sehr unterschiedlich.',
    ),
    roast: tx(
      'Typisk dyrere små partier. Mange rister dem lyst for at bevare det særlige.',
      'Usually pricier small lots. Many roast them light to keep what makes them special.',
      'Meist teurere Kleinpartien. Viele rösten sie hell, um das Besondere zu erhalten.',
    ),
  },
  {
    id: 'other',
    name: tx('Andet', 'Other', 'Andere'),
    how: tx(
      'Bruges, når butikken ikke oplyser processen i varens navn eller kategori, og for særlige metoder som wet-hulled (Sumatra) og monsooned (Indien).',
      'Used when the shop does not state the process in the product name or category, and for special methods such as wet-hulled (Sumatra) and monsooned (India).',
      'Wird verwendet, wenn der Shop die Aufbereitung nicht im Produktnamen oder in der Kategorie nennt, sowie für Sonderverfahren wie wet-hulled (Sumatra) und monsooned (Indien).',
    ),
    taste: tx(
      'Kan være hvad som helst – se butikkens beskrivelse af den enkelte kaffe.',
      'Could be anything – see the shop’s description of the individual coffee.',
      'Kann alles sein – siehe die Beschreibung des jeweiligen Kaffees im Shop.',
    ),
  },
];

const L = {
  processesTitle: tx('Processer forklaret', 'Processes explained', 'Aufbereitungen erklärt'),
  processesIntro: tx(
    'Processen er måden, kaffebærret bliver til en tør, grøn bønne på. Den betyder meget for smagen – og lidt for, hvordan bønnen opfører sig, når du rister den.',
    'The process is how the coffee cherry becomes a dry, green bean. It matters a lot for flavour – and a little for how the bean behaves when you roast it.',
    'Die Aufbereitung ist der Weg von der Kaffeekirsche zur trockenen Rohbohne. Sie prägt den Geschmack stark – und ein wenig das Verhalten der Bohne beim Rösten.',
  ),
  taste: tx('Smag:', 'Flavour:', 'Geschmack:'),
  roast: tx('Ristning:', 'Roasting:', 'Röstung:'),
  speciesTitle: tx('Arabica og robusta', 'Arabica and robusta', 'Arabica und Robusta'),
  species: tx(
    'Arabica er den mest udbredte art blandt specialkaffe: mere syre, sødme og aroma. Robusta har mere koffein, mere bitterhed og krop og giver tyk crema – derfor bruges den ofte som en mindre del af en espressoblanding.',
    'Arabica is the most common species in specialty coffee: more acidity, sweetness and aroma. Robusta has more caffeine, more bitterness and body and gives a thick crema – which is why it is often a smaller part of an espresso blend.',
    'Arabica ist die häufigste Art im Spezialitätenkaffee: mehr Säure, Süße und Aroma. Robusta hat mehr Koffein, mehr Bitterkeit und Körper und sorgt für dichte Crema – daher oft ein kleinerer Anteil in Espressomischungen.',
  ),
  howTitle: tx('Sådan regner BeanMe', 'How BeanMe calculates', 'So rechnet BeanMe'),
  howIntro: tx('Kort om, hvad tallene dækker – og hvad de ikke gør.', 'Briefly what the numbers cover – and what they do not.', 'Kurz erklärt, was die Zahlen abdecken – und was nicht.'),
  priceTitle: tx('Prisen', 'The price', 'Der Preis'),
  price1: tx(
    'For hver bønne i din blanding finder BeanMe den billigste kombination af posestørrelser, der giver mindst den mængde, du skal bruge. Derefter sammenlignes det at købe alt ét sted med at dele ordren mellem flere butikker – med fragten lagt oveni hver ordre.',
    'For each bean in your blend BeanMe finds the cheapest combination of bag sizes that gives at least the amount you need. It then compares buying everything in one place with splitting the order between several shops – with shipping added to each order.',
    'Für jede Bohne deiner Mischung findet BeanMe die günstigste Kombination von Packungsgrößen, die mindestens die benötigte Menge ergibt. Danach wird der Kauf in einem Shop mit dem Aufteilen auf mehrere Shops verglichen – jeweils inklusive Versand.',
  ),
  price2: tx(
    'Koffeinfri kaffe er taget ud, så den ikke vælges som billigste bønne fra et land.',
    'Decaf is left out so it is never picked as the cheapest bean from a country.',
    'Entkoffeinierter Kaffee ist ausgeschlossen, damit er nicht als günstigste Bohne eines Landes gewählt wird.',
  ),
  shipTitle: tx('Fragt, told og valuta', 'Shipping, customs and currency', 'Versand, Zoll und Währung'),
  ship1: tx(
    'Fragtpriserne er lagt ind pr. butik og leveringsland. Står der «anslået», oplyser butikken først prisen ved kassen, og tallet er et skøn.',
    'Shipping prices are entered per shop and destination country. “Estimated” means the shop only shows the price at checkout, and the figure is a guess.',
    'Die Versandkosten sind je Shop und Lieferland hinterlegt. „Geschätzt“ bedeutet, dass der Shop den Preis erst an der Kasse nennt und die Zahl eine Schätzung ist.',
  ),
  ship2: tx(
    "Sendes en pakke over EU's ydre grænse, kan told, moms og gebyr komme oveni – det er ikke regnet med. Beløb i andre valutaer er omregnet med vejledende kurser.",
    'If a parcel crosses the EU’s outer border, customs duty, VAT and fees may be added – these are not included. Amounts in other currencies are converted at indicative rates.',
    'Überschreitet ein Paket die EU-Außengrenze, können Zoll, Einfuhrumsatzsteuer und Gebühren hinzukommen – das ist nicht eingerechnet. Beträge in anderen Währungen sind mit Richtkursen umgerechnet.',
  ),
  dataTitle: tx('Data', 'Data', 'Daten'),
  data: tx(
    'Priserne hentes automatisk fra butikkernes egne sider én gang i døgnet, senest {date}. Land og proces læses fra varens navn og kategori, så enkelte varer kan være placeret forkert. Tjek altid pris og lager hos butikken, før du bestiller.',
    'Prices are read automatically from the shops’ own sites once a day, most recently on {date}. Country and process are read from the product name and category, so a few items may be misplaced. Always check price and stock with the shop before ordering.',
    'Die Preise werden einmal täglich automatisch von den Seiten der Shops gelesen, zuletzt am {date}. Land und Aufbereitung stammen aus Produktname und Kategorie, einzelne Artikel können daher falsch zugeordnet sein. Prüfe Preis und Verfügbarkeit immer im Shop, bevor du bestellst.',
  ),
};

/** Typical cup profile by origin. General tendencies only. */
const ORIGIN_INFO: Record<string, Text> = {
  BR: tx('Nødder, chokolade og lav syre. Den klassiske bund i en espressoblanding.', 'Nuts, chocolate and low acidity. The classic base of an espresso blend.', 'Nuss, Schokolade und wenig Säure. Die klassische Basis einer Espressomischung.'),
  CO: tx('Afbalanceret med karamel, rød frugt og medium syre. Fungerer både alene og i blandinger.', 'Balanced, with caramel, red fruit and medium acidity. Works on its own and in blends.', 'Ausgewogen mit Karamell, roter Frucht und mittlerer Säure. Funktioniert solo und in Mischungen.'),
  ET: tx('Blomster, citrus og te-agtig lethed som vasket; blåbær og jordbær som natural.', 'Floral, citrus and tea-like when washed; blueberry and strawberry as a natural.', 'Gewaschen blumig, zitrisch und teeartig; als Natural Blaubeere und Erdbeere.'),
  KE: tx('Kraftig, saftig syre med solbær og tomat. Giver liv til en blanding i små mængder.', 'Bright, juicy acidity with blackcurrant and tomato. Lifts a blend in small amounts.', 'Kräftige, saftige Säure mit schwarzer Johannisbeere und Tomate. Belebt eine Mischung schon in kleinen Mengen.'),
  GT: tx('Chokolade, krydderi og en frisk æbleagtig syre. Fyldig krop.', 'Chocolate, spice and a crisp apple-like acidity. Full body.', 'Schokolade, Gewürze und eine frische, apfelartige Säure. Voller Körper.'),
  HN: tx('Blød og sød med karamel, nødder og mild frugt. Ofte god værdi for pengene.', 'Soft and sweet with caramel, nuts and mild fruit. Often good value.', 'Weich und süß mit Karamell, Nuss und milder Frucht. Oft ein gutes Preis-Leistungs-Verhältnis.'),
  CR: tx('Ren og sød med honning, citrus og lys frugt. Kendt for honey-processer.', 'Clean and sweet with honey, citrus and light fruit. Known for honey processing.', 'Sauber und süß mit Honig, Zitrus und heller Frucht. Bekannt für Honey-Aufbereitung.'),
  PE: tx('Mild og rund med nødder, kakao og blid syre. Meget er økologisk.', 'Mild and round with nuts, cocoa and gentle acidity. Much of it is organic.', 'Mild und rund mit Nuss, Kakao und sanfter Säure. Vieles ist bio.'),
  ID: tx('Tung krop, jordet og krydret med lav syre – især Sumatra. Giver dybde i mørke ristninger.', 'Heavy body, earthy and spicy with low acidity – Sumatra especially. Adds depth to dark roasts.', 'Schwerer Körper, erdig und würzig mit wenig Säure – besonders Sumatra. Gibt dunklen Röstungen Tiefe.'),
  RW: tx('Rød frugt, appelsin og te-agtig sødme med frisk syre.', 'Red fruit, orange and tea-like sweetness with fresh acidity.', 'Rote Früchte, Orange und teeartige Süße mit frischer Säure.'),
  IN: tx('Krydret og fyldig med lav syre. Robusta og monsooned malabar bruges ofte til espresso.', 'Spicy and full-bodied with low acidity. Robusta and monsooned malabar are often used for espresso.', 'Würzig und körperreich mit wenig Säure. Robusta und Monsooned Malabar werden oft für Espresso verwendet.'),
  VN: tx('Mest robusta: kraftig, bitter og med meget krop og crema.', 'Mostly robusta: strong, bitter, with lots of body and crema.', 'Überwiegend Robusta: kräftig, bitter, mit viel Körper und Crema.'),
  UG: tx('Robusta med kakao og krop; arabica fra bjergene med mørk frugt og chokolade.', 'Robusta with cocoa and body; mountain-grown arabica with dark fruit and chocolate.', 'Robusta mit Kakao und Körper; Hochland-Arabica mit dunkler Frucht und Schokolade.'),
  SV: tx('Sød og cremet med karamel, mælkechokolade og blød syre.', 'Sweet and creamy with caramel, milk chocolate and soft acidity.', 'Süß und cremig mit Karamell, Milchschokolade und weicher Säure.'),
  NI: tx('Chokolade, nødder og mild frugt med medium krop.', 'Chocolate, nuts and mild fruit with medium body.', 'Schokolade, Nuss und milde Frucht bei mittlerem Körper.'),
  MX: tx('Let og nøddeagtig med kakao og mild syre.', 'Light and nutty with cocoa and mild acidity.', 'Leicht und nussig mit Kakao und milder Säure.'),
  TZ: tx('Frisk syre, solbær og citrus – minder om Kenya, men lidt blødere.', 'Fresh acidity, blackcurrant and citrus – similar to Kenya but a little softer.', 'Frische Säure, schwarze Johannisbeere und Zitrus – ähnlich wie Kenia, aber etwas weicher.'),
  BI: tx('Saftig og sød med rød frugt og citrus.', 'Juicy and sweet with red fruit and citrus.', 'Saftig und süß mit roter Frucht und Zitrus.'),
  PA: tx('Elegant og blomstret; kendt for den dyre geisha-sort.', 'Elegant and floral; known for the expensive geisha variety.', 'Elegant und blumig; bekannt für die teure Varietät Geisha.'),
  YE: tx('Tørret frugt, vin og krydderi. Små, dyre partier.', 'Dried fruit, wine and spice. Small, expensive lots.', 'Trockenfrüchte, Wein und Gewürze. Kleine, teure Partien.'),
};

export function ProcessPage() {
  const { lang } = useT();
  return (
    <>
      <section className="card">
        <h2 className="first">{L.processesTitle[lang]}</h2>
        <p className="muted">{L.processesIntro[lang]}</p>
      </section>
      {PROCESS_INFO.map((p) => (
        <section className="card info" key={p.id}>
          <h3>{p.name[lang]}</h3>
          <p>{p.how[lang]}</p>
          <p>
            <strong>{L.taste[lang]}</strong> {p.taste[lang]}
          </p>
          {p.roast && (
            <p>
              <strong>{L.roast[lang]}</strong> {p.roast[lang]}
            </p>
          )}
        </section>
      ))}
      <section className="card info">
        <h3>{L.speciesTitle[lang]}</h3>
        <p>{L.species[lang]}</p>
      </section>
    </>
  );
}

const shipsTo = (shop: Shop, dest: string) => shop.shipping.some((r) => r.to.includes(dest) || r.to.includes('*'));

export function OriginsPage(props: { data: Dataset; dest: string; money: (dkk: number) => string; onPick: (origin: string) => void }) {
  const { lang, t } = useT();
  const { data, dest } = props;
  const shops = new Map(data.shops.map((s) => [s.id, s]));
  const stats = new Map<string, { n: number; min: number }>();
  for (const o of data.offers) {
    const shop = shops.get(o.shopId);
    if (!shop || !o.inStock || !shipsTo(shop, dest)) continue;
    const perKg = Math.min(...o.packs.map((p) => p.price / p.kg)) * (data.rates[shop.currency] ?? 1);
    const s = stats.get(o.origin) ?? { n: 0, min: Infinity };
    stats.set(o.origin, { n: s.n + 1, min: Math.min(s.min, perKg) });
  }
  const all = [...new Set(data.offers.map((o) => o.origin))];
  const described = Object.keys(ORIGIN_INFO).filter((c) => all.includes(c));
  const rest = all.filter((c) => !ORIGIN_INFO[c]).sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), lang));
  const price = (c: string) => {
    const s = stats.get(c);
    return s ? t('fromPrice', { price: props.money(s.min), n: s.n }) : t('noneNow');
  };
  return (
    <>
      <section className="card">
        <h2 className="first">{t('nav.lande')}</h2>
        <p className="muted">{t('originsIntro', { dest: countryName(dest, lang) })}</p>
      </section>
      {described.map((c) => (
        <section className="card info" key={c}>
          <h3>
            {flag(c)} {countryName(c, lang)}
          </h3>
          <p>{ORIGIN_INFO[c][lang]}</p>
          <p className="rowline">
            <span className="muted">{price(c)}</span>
            {stats.has(c) && (
              <button className="ghost small" onClick={() => props.onPick(c)}>
                {t('findThese')}
              </button>
            )}
          </p>
        </section>
      ))}
      {rest.length > 0 && (
        <section className="card info">
          <h3>{t('otherOrigins')}</h3>
          <ul className="plain">
            {rest.map((c) => (
              <li key={c}>
                <span>
                  {flag(c)} {countryName(c, lang)} <small className="muted">· {price(c)}</small>
                </span>
                {stats.has(c) && (
                  <button className="ghost small" onClick={() => props.onPick(c)}>
                    {t('findThese')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const shopMoney = (lang: Lang) => (amount: number, currency: string) =>
  new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);

export function ShopsPage({ data, dest }: { data: Dataset; dest: string }) {
  const { lang, t } = useT();
  const money = shopMoney(lang);
  const shipping = (shop: Shop) => {
    const rule = shop.shipping.find((r) => r.to.includes(dest)) ?? shop.shipping.find((r) => r.to.includes('*'));
    if (!rule) return null;
    const prices = rule.tiers.map((x) => x.price);
    const [low, high] = [Math.min(...prices), Math.max(...prices)];
    const price = low === high ? money(low, shop.currency) : `${money(low, shop.currency)}–${money(high, shop.currency)} ${t('byWeight')}`;
    return `${rule.estimated ? t('approx') : ''}${price}${rule.freeOver ? `, ${t('freeOver', { amount: money(rule.freeOver, shop.currency) })}` : ''}`;
  };
  const rows = data.shops
    .map((shop) => {
      const offers = data.offers.filter((o) => o.shopId === shop.id);
      return { shop, count: offers.length, inStock: offers.filter((o) => o.inStock).length, shipping: shipping(shop) };
    })
    .sort((a, b) => Number(!a.shipping) - Number(!b.shipping) || b.inStock - a.inStock);
  const destName = countryName(dest, lang);
  return (
    <>
      <section className="card">
        <h2 className="first">{t('nav.butikker')}</h2>
        <p className="muted">{t('shopsIntro', { n: rows.length, m: rows.filter((r) => r.shipping).length, dest: destName })}</p>
      </section>
      {rows.map(({ shop, count, inStock, shipping }) => (
        <section className={`card info shop${shipping ? '' : ' off'}`} key={shop.id}>
          <h3>
            {flag(shop.country)}{' '}
            <a href={shop.url} target="_blank" rel="noreferrer">
              {shop.name}
            </a>
          </h3>
          <p>{t('shopLine', { country: countryName(shop.country, lang), count, stock: inStock, cur: shop.currency })}</p>
          <p>
            <strong>{t('shipTo', { dest: destName })}</strong> {shipping ?? t('noShip')}
          </p>
        </section>
      ))}
    </>
  );
}

export function ChangesPage({ data, history }: { data: Dataset; history: History | null | undefined }) {
  const { lang, t } = useT();
  const money = shopMoney(lang);
  const shops = new Map(data.shops.map((s) => [s.id, s]));
  const changes = !history
    ? []
    : data.offers
        .flatMap((offer) => {
          const points = history.prices[offer.id] ?? [];
          const shop = shops.get(offer.shopId);
          if (points.length < 2 || !shop) return [];
          const [[, before], [date, now]] = points.slice(-2);
          return [{ offer, shop, before, now, date, pct: Math.round((now / before - 1) * 100) }];
        })
        .sort((a, b) => b.date.localeCompare(a.date) || a.pct - b.pct)
        .slice(0, 100);
  return (
    <>
      <section className="card">
        <h2 className="first">{t('nav.priser')}</h2>
        <p className="muted">
          {history ? t('changesIntro', { date: shortDate(history.since, lang) }) : history === null ? t('noHistory') : t('loading')}
        </p>
      </section>
      {history && changes.length === 0 && (
        <section className="card info">
          <p>{t('noChanges')}</p>
        </section>
      )}
      {changes.length > 0 && (
        <section className="card info">
          <ul className="plain changes">
            {changes.map((c) => (
              <li key={c.offer.id}>
                <span>
                  <a href={c.offer.url} target="_blank" rel="noreferrer">
                    {flag(c.offer.origin)} {c.offer.name}
                  </a>
                  <small className="muted">
                    {c.shop.name} · {shortDate(c.date, lang)}
                  </small>
                </span>
                <span className="num">
                  <span className={c.pct < 0 ? 'down' : 'up'}>
                    {c.pct < 0 ? '↓' : '↑'} {Math.abs(c.pct)} %
                  </span>
                  <small>
                    {money(c.before, c.shop.currency)} → {money(c.now, c.shop.currency)}/kg
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function HowPage({ data }: { data: Dataset }) {
  const { lang } = useT();
  return (
    <>
      <section className="card">
        <h2 className="first">{L.howTitle[lang]}</h2>
        <p className="muted">{L.howIntro[lang]}</p>
      </section>
      <section className="card info">
        <h3>{L.priceTitle[lang]}</h3>
        <p>{L.price1[lang]}</p>
        <p>{L.price2[lang]}</p>
      </section>
      <section className="card info">
        <h3>{L.shipTitle[lang]}</h3>
        <p>{L.ship1[lang]}</p>
        <p>{L.ship2[lang]}</p>
      </section>
      <section className="card info">
        <h3>{L.dataTitle[lang]}</h3>
        <p>{L.data[lang].replace('{date}', shortDate(data.updated, lang))}</p>
      </section>
    </>
  );
}

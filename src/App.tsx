import { useEffect, useMemo, useRef, useState } from 'react';
import { optimize } from './optimizer';
import { PROCESSES, SPECIES, countryName, flag, kg, moneyFormatter, shortDate } from './format';
import { LANGS, LangContext, detectLang, translate, useT, type Lang } from './i18n';
import { ChangesPage, HowPage, OriginsPage, PAGES, ProcessPage, ShopsPage, type PageId } from './Pages';
import type { BlendPart, Dataset, Filter, History, Plan, Process, Species } from './types';

type SavedBlend = { name: string; parts: BlendPart[] };
type State = {
  mode: 'single' | 'blend';
  single: Filter;
  blend: BlendPart[];
  totalKg: number;
  dest: string;
  currency: string;
  inStockOnly: boolean;
  lang: Lang;
  saved: SavedBlend[];
};

const emptyFilter: Filter = { origin: '', process: '', species: '', organic: false };
const defaults: State = {
  mode: 'blend',
  single: { ...emptyFilter, origin: 'CO' },
  blend: [
    { ...emptyFilter, origin: 'CO', pct: 70 },
    { ...emptyFilter, origin: 'BR', pct: 30 },
  ],
  totalKg: 10,
  dest: 'DK',
  currency: 'DKK',
  inStockOnly: true,
  lang: 'da',
  saved: [],
};
const STORE = 'beanme-state-v1';
const SUGGEST_URL = 'https://github.com/drovik/BeanMe/issues/new';
const EU = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
const PART_COLORS = ['#8a5a36', '#8fa564', '#c98a4b', '#4f3323', '#b8b089', '#6b7f4a'];

const pageFromHash = (): PageId => {
  const id = decodeURIComponent(location.hash.slice(1));
  return (PAGES as readonly string[]).includes(id) ? (id as PageId) : '';
};

function loadState(): State {
  try {
    const stored = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    return { ...defaults, lang: detectLang(), ...stored };
  } catch {
    return { ...defaults, lang: detectLang() };
  }
}

export default function App() {
  const [data, setData] = useState<Dataset | null>(null);
  const [history, setHistory] = useState<History | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [state, setState] = useState<State>(loadState);
  const set = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));
  const lang = state.lang;
  const t = translate(lang);

  useEffect(() => {
    const get = (file: string) => fetch(`${import.meta.env.BASE_URL}data/${file}`).then((r) => (r.ok ? r.json() : Promise.reject()));
    get('offers.json').then(setData).catch(() => setError(true));
    get('history.json').then(setHistory).catch(() => setHistory(null));
  }, []);

  const [page, setPage] = useState<PageId>(pageFromHash);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onHash = () => {
      setPage(pageFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch {
      // Storage can be unavailable (private mode): the app still works, it just forgets.
    }
  }, [state]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const origins = useMemo(
    () => [...new Set(data?.offers.map((o) => o.origin))].sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), lang)),
    [data, lang],
  );
  const destinations = useMemo(() => {
    const all = new Set(data?.shops.flatMap((s) => s.shipping.flatMap((r) => r.to)));
    all.delete('*');
    all.add(state.dest);
    return [...all].sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), lang));
  }, [data, state.dest, lang]);

  const parts: BlendPart[] = state.mode === 'single' ? [{ ...state.single, pct: 100 }] : state.blend;
  const sum = parts.reduce((s, p) => s + (p.pct || 0), 0);
  const valid = state.totalKg > 0 && sum === 100 && parts.every((p) => p.pct > 0);

  const result = useMemo(
    () => (data && valid ? optimize(data, { parts, totalKg: state.totalKg, dest: state.dest, inStockOnly: state.inStockOnly }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, valid, JSON.stringify(parts), state.totalKg, state.dest, state.inStockOnly],
  );

  const money = useMemo(() => moneyFormatter(state.currency, data?.rates ?? { DKK: 1 }, lang), [state.currency, data, lang]);

  const setPart = (i: number, patch: Partial<BlendPart>) =>
    set({ blend: state.blend.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  const describe = (p: Filter) =>
    [p.origin ? countryName(p.origin, lang) : t('beans'), p.process && t(`proc.${p.process}`).toLowerCase(), p.species, p.organic && t('organicShort')]
      .filter(Boolean)
      .join(' ');
  const blendText = (b: BlendPart[]) => b.map((p) => `${p.pct} % ${describe(p)}`).join(' + ');

  const destSelect = (
    <select id="dest" value={state.dest} onChange={(e) => set({ dest: e.target.value })}>
      {destinations.map((c) => (
        <option key={c} value={c}>{flag(c)} {countryName(c, lang)}</option>
      ))}
    </select>
  );
  const currencySelect = (
    <select id="currency" value={state.currency} onChange={(e) => set({ currency: e.target.value })}>
      {Object.keys(data?.rates ?? { DKK: 1 }).map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );

  return (
    <LangContext.Provider value={lang}>
      <header className="hero">
        <div className="wrap">
          <div className="brand">
            <div className="menu" ref={menuRef}>
              <button className="menu-btn" aria-label={t('menu')} aria-haspopup="true" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
                <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" width="44" height="44" />
                <span className="burger" aria-hidden="true" />
              </button>
              {menuOpen && (
                <nav className="menu-list">
                  {PAGES.map((id) => (
                    <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
                      {t(`nav.${id}`)}
                    </a>
                  ))}
                  <a className="ext" href={SUGGEST_URL} target="_blank" rel="noreferrer" title={t('suggestNote')} onClick={() => setMenuOpen(false)}>
                    {t('suggest')} ↗
                  </a>
                </nav>
              )}
            </div>
            <div>
              <h1>BeanMe</h1>
              <p>{t('tagline')}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="wrap">
        {page === 'processer' && <ProcessPage />}
        {page === 'lande' && data && (
          <OriginsPage
            data={data}
            dest={state.dest}
            money={money}
            onPick={(origin) => {
              set({ mode: 'single', single: { ...emptyFilter, origin } });
              location.hash = '';
            }}
          />
        )}
        {page === 'butikker' && data && <ShopsPage data={data} dest={state.dest} />}
        {page === 'priser' && data && <ChangesPage data={data} history={history} />}
        {page === 'beregning' && data && <HowPage data={data} />}
        {page === 'blandinger' && (
          <>
            <section className="card">
              <h2 className="first">{t('nav.blandinger')}</h2>
              <p className="muted">{state.saved.length ? t('savedLocal') : t('noSaved')}</p>
            </section>
            {state.saved.map((b, i) => (
              <section className="card info" key={b.name}>
                <h3>{b.name}</h3>
                <p>{blendText(b.parts)}</p>
                <p className="rowline">
                  <button
                    className="ghost small"
                    onClick={() => {
                      set({ mode: 'blend', blend: b.parts });
                      location.hash = '';
                    }}
                  >
                    {t('use')}
                  </button>
                  <button className="ghost small danger" onClick={() => set({ saved: state.saved.filter((_, j) => j !== i) })}>
                    {t('del')}
                  </button>
                </p>
              </section>
            ))}
          </>
        )}
        {page === 'indstillinger' && (
          <>
            <section className="card">
              <h2 className="first">{t('nav.indstillinger')}</h2>
              <p className="muted">{t('settingsNote')}</p>
            </section>
            <section className="card grid">
              <label>
                {t('language')}
                <select id="lang" value={lang} onChange={(e) => set({ lang: e.target.value as Lang })}>
                  {Object.entries(LANGS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                {t('deliverTo')}
                {destSelect}
              </label>
              <label>
                {t('showPricesIn')}
                {currencySelect}
              </label>
              <label className="check">
                <input id="stock" type="checkbox" checked={state.inStockOnly} onChange={(e) => set({ inStockOnly: e.target.checked })} />
                {t('inStockOnly')}
              </label>
            </section>
          </>
        )}
        {page !== '' && (
          <p className="back">
            <a href="#">{t('back')}</a>
          </p>
        )}

        {page === '' && (
          <>
            {data?.demo && <p className="notice">{t('demo')}</p>}

            <section className="card">
              <div className="tabs" role="tablist">
                {(['single', 'blend'] as const).map((m) => (
                  <button key={m} role="tab" aria-selected={state.mode === m} className={state.mode === m ? 'on' : ''} onClick={() => set({ mode: m })}>
                    {t(m)}
                  </button>
                ))}
              </div>

              {state.mode === 'single' ? (
                <div className="grid">
                  <label>
                    {t('country')}
                    <OriginSelect value={state.single.origin} origins={origins} any onChange={(origin) => set({ single: { ...state.single, origin } })} />
                  </label>
                  <label>
                    {t('process')}
                    <ProcessSelect value={state.single.process} onChange={(process) => set({ single: { ...state.single, process } })} />
                  </label>
                  <label>
                    {t('species')}
                    <select value={state.single.species} onChange={(e) => set({ single: { ...state.single, species: e.target.value as Species | '' } })}>
                      <option value="">{t('all')}</option>
                      {Object.entries(SPECIES).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={state.single.organic} onChange={(e) => set({ single: { ...state.single, organic: e.target.checked } })} />
                    {t('organicOnly')}
                  </label>
                </div>
              ) : (
                <>
                  <div className="mixbar" aria-hidden="true">
                    {state.blend.map((p, i) => (
                      <span key={i} style={{ flexGrow: Math.max(p.pct || 0, 0), background: PART_COLORS[i % PART_COLORS.length] }}>
                        {p.pct >= 12 ? `${p.pct}%` : ''}
                      </span>
                    ))}
                  </div>
                  <ul className="parts">
                    {state.blend.map((p, i) => (
                      <li key={i}>
                        <i style={{ background: PART_COLORS[i % PART_COLORS.length] }} />
                        <OriginSelect label={t('country')} value={p.origin} origins={origins} onChange={(origin) => setPart(i, { origin })} />
                        <ProcessSelect label={t('process')} value={p.process} onChange={(process) => setPart(i, { process })} />
                        <span className="pct">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={100}
                            aria-label={t('pctLabel')}
                            value={p.pct || ''}
                            onChange={(e) => setPart(i, { pct: Math.round(Number(e.target.value)) })}
                          />
                          %
                        </span>
                        <button className="icon" aria-label={t('removeBean')} disabled={state.blend.length < 2} onClick={() => set({ blend: state.blend.filter((_, j) => j !== i) })}>
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="row">
                    <button
                      className="ghost"
                      disabled={state.blend.length >= 6}
                      onClick={() =>
                        set({
                          blend: [
                            ...state.blend,
                            { ...emptyFilter, origin: origins.find((o) => !state.blend.some((p) => p.origin === o)) ?? origins[0] ?? '', pct: Math.max(100 - sum, 0) },
                          ],
                        })
                      }
                    >
                      {t('addBean')}
                    </button>
                    <span className={sum === 100 ? 'sum ok' : 'sum bad'}>{sum === 100 ? t('sumOk') : t('sumBad', { sum })}</span>
                  </div>
                  <SaveBlend
                    disabled={sum !== 100}
                    saved={state.saved}
                    onSave={(name) => set({ saved: [...state.saved.filter((b) => b.name !== name), { name, parts: state.blend }] })}
                    onUse={(b) => set({ blend: b.parts })}
                  />
                </>
              )}
            </section>

            <section className="card grid">
              <label>
                {t('qty')}
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  step={0.5}
                  value={state.totalKg || ''}
                  onChange={(e) => set({ totalKg: Math.min(Math.max(Number(e.target.value), 0), 500) })}
                />
              </label>
              <label>
                {t('deliverTo')}
                {destSelect}
              </label>
              <label>
                {t('showPricesIn')}
                {currencySelect}
              </label>
              <label className="check">
                <input type="checkbox" checked={state.inStockOnly} onChange={(e) => set({ inStockOnly: e.target.checked })} />
                {t('inStockOnly')}
              </label>
            </section>

            <section aria-live="polite">
              {error && <p className="notice bad">{t('loadError')}</p>}
              {!data && !error && <p className="muted">{t('loading')}</p>}
              {data && !valid && <p className="muted">{t('fillIn')}</p>}
              {result && result.missing.length > 0 && (
                <p className="notice bad">
                  {t('noShops', { what: result.missing.map((i) => describe(parts[i])).join(t('and')), dest: countryName(state.dest, lang) })}
                </p>
              )}
              {result && result.plans.length > 0 && (
                <>
                  <PlanCard plan={result.plans[0]} parts={parts} dest={state.dest} money={money} best mode={state.mode} history={history} />
                  {result.plans.length > 1 && (
                    <>
                      <h2>{t(state.mode === 'single' ? 'otherOffers' : 'otherWays')}</h2>
                      {result.plans.slice(1, 9).map((p, i) => (
                        <details key={i} className="alt">
                          <summary>
                            <span>
                              {state.mode === 'single'
                                ? `${p.orders[0].lines[0].offer.name} · ${p.orders[0].shop.name}`
                                : p.orders.map((o) => o.shop.name).join(' + ')}
                            </span>
                            <span className="num">
                              {money(p.total)}
                              <small>+{money(p.total - result.plans[0].total)}</small>
                            </span>
                          </summary>
                          <PlanCard plan={p} parts={parts} dest={state.dest} money={money} mode={state.mode} history={history} />
                        </details>
                      ))}
                    </>
                  )}
                </>
              )}
            </section>
          </>
        )}

        {data && <footer>{t('footer', { date: shortDate(data.updated, lang), offers: data.offers.length, shops: data.shops.length })}</footer>}
      </main>
    </LangContext.Provider>
  );
}

function SaveBlend(props: { disabled: boolean; saved: SavedBlend[]; onSave: (name: string) => void; onUse: (b: SavedBlend) => void }) {
  const { t } = useT();
  const [name, setName] = useState('');
  const [done, setDone] = useState(false);
  return (
    <div className="saveblend">
      {props.saved.length > 0 && (
        <div className="chips">
          {props.saved.map((b) => (
            <button key={b.name} className="chip" onClick={() => props.onUse(b)}>
              {b.name}
            </button>
          ))}
        </div>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || props.disabled) return;
          props.onSave(name.trim().slice(0, 40));
          setName('');
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        }}
      >
        <input id="blend-name" type="text" maxLength={40} placeholder={t('blendName')} aria-label={t('blendName')} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="ghost" disabled={props.disabled || !name.trim()}>
          {done ? `✓ ${t('saved')}` : t('saveBlend')}
        </button>
      </form>
    </div>
  );
}

function OriginSelect(props: { value: string; origins: string[]; any?: boolean; label?: string; onChange: (v: string) => void }) {
  const { lang, t } = useT();
  const list = props.value && !props.origins.includes(props.value) ? [props.value, ...props.origins] : props.origins;
  return (
    <select aria-label={props.label} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
      {props.any && <option value="">{t('allCountries')}</option>}
      {list.map((o) => (
        <option key={o} value={o}>{flag(o)} {countryName(o, lang)}</option>
      ))}
    </select>
  );
}

function ProcessSelect(props: { value: Process | ''; label?: string; onChange: (v: Process | '') => void }) {
  const { t } = useT();
  return (
    <select aria-label={props.label} value={props.value} onChange={(e) => props.onChange(e.target.value as Process | '')}>
      <option value="">{t('allProcesses')}</option>
      {PROCESSES.map((k) => (
        <option key={k} value={k}>{t(`proc.${k}`)}</option>
      ))}
    </select>
  );
}

/** "↓ 4 % since 12.12.2026" when the offer's price per kg has changed since it was first seen. */
function Trend({ points }: { points?: [string, number][] }) {
  const { lang, t } = useT();
  if (!points || points.length < 2) return null;
  const [[, before], [date, now]] = points.slice(-2);
  const pct = Math.round((now / before - 1) * 100);
  if (!pct) return null;
  return (
    <span className={pct < 0 ? 'down' : 'up'}>
      {' '}· {pct < 0 ? '↓' : '↑'} {Math.abs(pct)} % {t('since', { date: shortDate(date, lang) })}
    </span>
  );
}

function PlanCard(props: { plan: Plan; parts: BlendPart[]; dest: string; money: (v: number) => string; best?: boolean; mode: State['mode']; history?: History | null }) {
  const { lang, t } = useT();
  const { plan, money } = props;
  return (
    <article className={props.best ? 'plan best' : 'plan'}>
      {props.best && (
        <div className="total">
          <div>
            <span className="tag">{t('bestBuy')}</span>
            <strong>{money(plan.total)}</strong>
            <span className="muted">{t('inclShipping', { dest: countryName(props.dest, lang) })}</span>
          </div>
          <div className="perkg">
            <strong>{money(plan.perKg)}</strong>
            <span>{t('perKg')}</span>
          </div>
        </div>
      )}
      {plan.orders.map((o) => (
        <div className="order" key={o.shop.id}>
          <h3>
            {flag(o.shop.country)} {o.shop.name}
          </h3>
          <ul>
            {o.lines.map((l) => (
              <li key={l.offer.id + l.part}>
                <div>
                  <a href={l.offer.url} target="_blank" rel="noreferrer">
                    {flag(l.offer.origin)} {countryName(l.offer.origin, lang)} – {l.offer.name}
                  </a>
                  <small>
                    {l.picks.map((p) => `${p.count} × ${kg(p.kg, lang)}`).join(' + ')}
                    {props.mode === 'blend' && ` · ${t('ofBlend', { pct: props.parts[l.part].pct })}`}
                    {l.boughtKg > l.neededKg + 0.01 && ` · ${t('youGet', { got: kg(l.boughtKg, lang), need: kg(l.neededKg, lang) })}`}
                    {!l.offer.inStock && ` · ${t('notInStock')}`}
                    <Trend points={props.history?.prices[l.offer.id]} />
                  </small>
                </div>
                <span className="num">{money(l.cost)}</span>
              </li>
            ))}
            <li className="ship">
              <div>
                {t('shipping')}
                {o.shippingEstimated && ` (${t('estimated')})`}
                <small>
                  {kg(o.weightKg, lang)}
                  {o.shippingEstimated && ` · ${t('estimatedNote')}`}
                </small>
              </div>
              <span className="num">{o.shipping ? money(o.shipping) : t('free')}</span>
            </li>
          </ul>
          {o.shop.country !== props.dest && !(o.shop.inEU && EU.has(props.dest)) && <p className="warn">{t('customs')}</p>}
        </div>
      ))}
      {!props.best && <p className="muted sumline">{t('totalLine', { total: money(plan.total), perKg: money(plan.perKg) })}</p>}
    </article>
  );
}

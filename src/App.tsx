import { useEffect, useMemo, useRef, useState } from 'react';
import { HowPage, PAGES, ProcessPage, ShopsPage, type PageId } from './Pages';
import { optimize } from './optimizer';
import { PROCESS, SPECIES, countryName, flag, kg, moneyFormatter } from './format';
import type { BlendPart, Dataset, Filter, Plan, Process, Species } from './types';

type State = {
  mode: 'single' | 'blend';
  single: Filter;
  blend: BlendPart[];
  totalKg: number;
  dest: string;
  currency: string;
  inStockOnly: boolean;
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
};
const STORE = 'beanme-state-v1';
const EU = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
const PART_COLORS = ['#8a5a36', '#8fa564', '#c98a4b', '#4f3323', '#b8b089', '#6b7f4a'];

const pageFromHash = (): PageId => {
  const id = decodeURIComponent(location.hash.slice(1));
  return PAGES.some((p) => p.id === id) ? (id as PageId) : '';
};

function loadState(): State {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') };
  } catch {
    return defaults;
  }
}

export default function App() {
  const [data, setData] = useState<Dataset | null>(null);
  const [error, setError] = useState(false);
  const [state, setState] = useState<State>(loadState);
  const set = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/offers.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError(true));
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
    localStorage.setItem(STORE, JSON.stringify(state));
  }, [state]);

  const origins = useMemo(
    () =>
      [...new Set(data?.offers.map((o) => o.origin))].sort((a, b) =>
        countryName(a).localeCompare(countryName(b), 'da'),
      ),
    [data],
  );
  const destinations = useMemo(() => {
    const all = new Set(data?.shops.flatMap((s) => s.shipping.flatMap((r) => r.to)));
    all.delete('*');
    all.add(state.dest);
    return [...all].sort((a, b) => countryName(a).localeCompare(countryName(b), 'da'));
  }, [data, state.dest]);

  const parts: BlendPart[] = state.mode === 'single' ? [{ ...state.single, pct: 100 }] : state.blend;
  const sum = parts.reduce((s, p) => s + (p.pct || 0), 0);
  const valid = state.totalKg > 0 && sum === 100 && parts.every((p) => p.pct > 0);

  const result = useMemo(
    () =>
      data && valid
        ? optimize(data, { parts, totalKg: state.totalKg, dest: state.dest, inStockOnly: state.inStockOnly })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, valid, JSON.stringify(parts), state.totalKg, state.dest, state.inStockOnly],
  );

  const money = useMemo(
    () => moneyFormatter(state.currency, data?.rates ?? { DKK: 1 }),
    [state.currency, data],
  );

  const setPart = (i: number, patch: Partial<BlendPart>) =>
    set({ blend: state.blend.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  return (
    <>
      <header className="hero">
        <div className="wrap">
          <div className="brand">
            <div className="menu" ref={menuRef}>
              <button className="menu-btn" aria-label="Menu" aria-haspopup="true" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
                <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" width="44" height="44" />
                <span className="burger" aria-hidden="true" />
              </button>
              {menuOpen && (
                <nav className="menu-list">
                  {PAGES.map((p) => (
                    <a key={p.id} href={`#${p.id}`} aria-current={page === p.id ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
                      {p.label}
                    </a>
                  ))}
                </nav>
              )}
            </div>
            <div>
              <h1>BeanMe</h1>
              <p>Grønne bønner til den bedste pris – leveret til døren</p>
            </div>
          </div>
        </div>
      </header>

      <main className="wrap">
        {page === 'processer' && <ProcessPage />}
        {page === 'butikker' && data && <ShopsPage data={data} dest={state.dest} />}
        {page === 'beregning' && data && <HowPage data={data} />}
        {page !== '' && (
          <p className="back">
            <a href="#">← Find bønner</a>
          </p>
        )}
        {page === '' && (<>
        {data?.demo && (
          <p className="notice">
            <strong>Demodata.</strong> Butikker og priser er opdigtede, indtil rigtige butikker er sat op.
          </p>
        )}

        <section className="card">
          <div className="tabs" role="tablist">
            {(['single', 'blend'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={state.mode === m}
                className={state.mode === m ? 'on' : ''}
                onClick={() => set({ mode: m })}
              >
                {m === 'single' ? 'Enkelt bønne' : 'Min blanding'}
              </button>
            ))}
          </div>

          {state.mode === 'single' ? (
            <div className="grid">
              <label>
                Land
                <OriginSelect value={state.single.origin} origins={origins} any onChange={(origin) => set({ single: { ...state.single, origin } })} />
              </label>
              <label>
                Proces
                <ProcessSelect value={state.single.process} onChange={(process) => set({ single: { ...state.single, process } })} />
              </label>
              <label>
                Art
                <select value={state.single.species} onChange={(e) => set({ single: { ...state.single, species: e.target.value as Species | '' } })}>
                  <option value="">Alle</option>
                  {Object.entries(SPECIES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={state.single.organic} onChange={(e) => set({ single: { ...state.single, organic: e.target.checked } })} />
                Kun økologisk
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
                    <OriginSelect label="Land" value={p.origin} origins={origins} onChange={(origin) => setPart(i, { origin })} />
                    <ProcessSelect label="Proces" value={p.process} onChange={(process) => setPart(i, { process })} />
                    <span className="pct">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={100}
                        aria-label="Andel i procent"
                        value={p.pct || ''}
                        onChange={(e) => setPart(i, { pct: Math.round(Number(e.target.value)) })}
                      />
                      %
                    </span>
                    <button
                      className="icon"
                      aria-label="Fjern bønne"
                      disabled={state.blend.length < 2}
                      onClick={() => set({ blend: state.blend.filter((_, j) => j !== i) })}
                    >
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
                  + Tilføj bønne
                </button>
                <span className={sum === 100 ? 'sum ok' : 'sum bad'}>
                  {sum === 100 ? 'I alt 100 %' : `I alt ${sum} % – skal give 100 %`}
                </span>
              </div>
            </>
          )}
        </section>

        <section className="card grid">
          <label>
            Mængde (kg)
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
            Leveres til
            <select value={state.dest} onChange={(e) => set({ dest: e.target.value })}>
              {destinations.map((c) => (
                <option key={c} value={c}>{flag(c)} {countryName(c)}</option>
              ))}
            </select>
          </label>
          <label>
            Vis priser i
            <select value={state.currency} onChange={(e) => set({ currency: e.target.value })}>
              {Object.keys(data?.rates ?? { DKK: 1 }).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={state.inStockOnly} onChange={(e) => set({ inStockOnly: e.target.checked })} />
            Kun varer på lager
          </label>
        </section>

        <section aria-live="polite">
          {error && <p className="notice bad">Kunne ikke hente priser. Tjek forbindelsen og prøv igen.</p>}
          {!data && !error && <p className="muted">Henter priser…</p>}
          {data && !valid && <p className="muted">Udfyld mængde og en blanding, der giver 100 %, for at se priser.</p>}
          {result && result.missing.length > 0 && (
            <p className="notice bad">
              Ingen butikker kan levere{' '}
              {result.missing.map((i) => describe(parts[i])).join(' og ')} til {countryName(state.dest)} lige nu.
              Prøv færre filtre.
            </p>
          )}
          {result && result.plans.length > 0 && (
            <>
              <PlanCard plan={result.plans[0]} parts={parts} dest={state.dest} money={money} best mode={state.mode} />
              {result.plans.length > 1 && (
                <>
                  <h2>{state.mode === 'single' ? 'Andre tilbud' : 'Andre måder at købe på'}</h2>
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
                      <PlanCard plan={p} parts={parts} dest={state.dest} money={money} mode={state.mode} />
                    </details>
                  ))}
                </>
              )}
            </>
          )}
        </section>
        </>)}

        {data && (
          <footer>
            Priser opdateret {new Date(data.updated).toLocaleDateString('da-DK')} · {data.offers.length} tilbud fra{' '}
            {data.shops.length} butikker · Valutakurser er vejledende.
          </footer>
        )}
      </main>
    </>
  );
}

function describe(p: Filter) {
  return [p.origin ? countryName(p.origin) : 'bønner', p.process && PROCESS[p.process].toLowerCase(), p.species, p.organic && 'øko']
    .filter(Boolean)
    .join(' ');
}

function OriginSelect(props: { value: string; origins: string[]; any?: boolean; label?: string; onChange: (v: string) => void }) {
  const list = props.value && !props.origins.includes(props.value) ? [props.value, ...props.origins] : props.origins;
  return (
    <select aria-label={props.label} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
      {props.any && <option value="">Alle lande</option>}
      {list.map((o) => (
        <option key={o} value={o}>{flag(o)} {countryName(o)}</option>
      ))}
    </select>
  );
}

function ProcessSelect(props: { value: Process | ''; label?: string; onChange: (v: Process | '') => void }) {
  return (
    <select aria-label={props.label} value={props.value} onChange={(e) => props.onChange(e.target.value as Process | '')}>
      <option value="">Alle processer</option>
      {Object.entries(PROCESS).map(([k, v]) => (
        <option key={k} value={k}>{v}</option>
      ))}
    </select>
  );
}

function PlanCard(props: { plan: Plan; parts: BlendPart[]; dest: string; money: (v: number) => string; best?: boolean; mode: State['mode'] }) {
  const { plan, money } = props;
  return (
    <article className={props.best ? 'plan best' : 'plan'}>
      {props.best && (
        <div className="total">
          <div>
            <span className="tag">Bedste køb</span>
            <strong>{money(plan.total)}</strong>
            <span className="muted">inkl. fragt til {countryName(props.dest)}</span>
          </div>
          <div className="perkg">
            <strong>{money(plan.perKg)}</strong>
            <span>pr. kg</span>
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
                    {flag(l.offer.origin)} {countryName(l.offer.origin)} – {l.offer.name}
                  </a>
                  <small>
                    {l.picks.map((p) => `${p.count} × ${kg(p.kg)}`).join(' + ')}
                    {props.mode === 'blend' && ` · ${props.parts[l.part].pct} % af blandingen`}
                    {l.boughtKg > l.neededKg + 0.01 && ` · du får ${kg(l.boughtKg)} (skal bruge ${kg(l.neededKg)})`}
                    {!l.offer.inStock && ' · ikke på lager'}
                  </small>
                </div>
                <span className="num">{money(l.cost)}</span>
              </li>
            ))}
            <li className="ship">
              <div>
                Fragt{o.shippingEstimated && ' (anslået)'}
                <small>
                  {kg(o.weightKg)}
                  {o.shippingEstimated && ' · butikken oplyser først prisen ved kassen'}
                </small>
              </div>
              <span className="num">{o.shipping ? money(o.shipping) : 'Gratis'}</span>
            </li>
          </ul>
          {o.shop.country !== props.dest && !(o.shop.inEU && EU.has(props.dest)) && (
            <p className="warn">Sendes over EU's ydre grænse – told, moms og gebyr kan komme oveni.</p>
          )}
        </div>
      ))}
      {!props.best && (
        <p className="muted sumline">
          I alt {money(plan.total)} · {money(plan.perKg)} pr. kg
        </p>
      )}
    </article>
  );
}

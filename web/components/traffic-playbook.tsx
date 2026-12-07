'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { budgetPlan, decideScale, decideTest, type Verdict } from '@/lib/traffic-plan';

/**
 * Playbook de tráfico interativo das Bank Offers (MVA): calculadora de orçamento por fase, semáforo de decisão e
 * checklist do passo a passo. O checklist fica salvo no navegador do afiliado.
 */

type Item = { id: string; title: string; detail?: string };
type Group = { id: string; title: string; items: Item[] };

const GROUPS: Group[] = [
  {
    id: 'perfil',
    title: 'Tu perfil, tu página y tu Instagram',
    items: [
      { id: 'fb-perfil', title: 'Crea tu perfil de Facebook', detail: 'Es necesario para anunciar en Facebook e Instagram. Si ya tienes uno, no necesitas crear otro.' },
      { id: 'fb-calienta', title: 'Calienta tu perfil', detail: 'Úsalo como un usuario común: da me gusta, comenta, publica, agrega amigos y únete a grupos.' },
      { id: 'fb-pagina', title: 'Crea una página de Facebook', detail: 'Es el “rostro” de tu anuncio. Nombre, foto de perfil y portada acordes al nicho.' },
      { id: 'ig-perfil', title: 'Crea un perfil de Instagram', detail: 'Nombre, usuario y foto de perfil acordes al nicho que vas a anunciar.' },
      { id: 'pagina-calienta', title: 'Calienta la página', detail: 'Usa la página con actividad real para mostrarle a Meta que no eres un bot.' },
    ],
  },
  {
    id: 'bm',
    title: 'Tu BM, tu cuenta publicitaria y tu píxel',
    items: [
      { id: 'bm', title: 'Crea tu BM', detail: 'El Business Manager es tu portafolio comercial: ahí creas tus cuentas publicitarias y campañas.' },
      { id: 'bm-conecta', title: 'Conecta tu página y tu Instagram al BM', detail: 'En Configuración del BM.' },
      { id: 'cuenta', title: 'Crea tu cuenta publicitaria', detail: 'En el BM, con tu método de pago.' },
      { id: 'pixel', title: 'Crea tu píxel', detail: 'En el BM, entra al Administrador de eventos.' },
      { id: 'pixel-tienda', title: 'Instala el píxel en tu tienda lista', detail: 'Copia el ID del píxel y reemplázalo en el código de tu tienda lista.' },
    ],
  },
  {
    id: 'campana',
    title: 'Configura tu campaña',
    items: [
      { id: 'publico', title: 'Público abierto, hombres y mujeres, hasta 55 años' },
      { id: 'paises', title: 'Ubicación Worldwide, excluyendo Chile, Venezuela, Taiwán, Singapur e India', detail: 'No funcionaron en nuestra operación.' },
      { id: 'creativo', title: 'Elige un anuncio de “Mejores anuncios”, más abajo en esta página' },
    ],
  },
  {
    id: 'fase1',
    title: 'Fase 1 · Prueba de anuncios (días 1 y 2)',
    items: [
      { id: 'f1-crea', title: 'Crea una campaña de COMPRA · CBO · 1-1-1', detail: 'Solo UN creativo por campaña.' },
      { id: 'f1-presupuesto', title: 'Presupuesto de ⅓ de tu comisión por día, durante 2 días' },
      { id: 'f1-decide', title: 'A los 2 días: 2 ventas o más avanza, menos de 2 pausa' },
    ],
  },
  {
    id: 'fase2',
    title: 'Fase 2 · Preescala (días 3 y 4)',
    items: [
      { id: 'f2-crea', title: 'Con el anuncio ganador, corre 1-1-1, 1-3-1 y 1-5-1 al mismo tiempo', detail: 'La 1-1-1 es la de la prueba con más presupuesto; 1-3-1 y 1-5-1 son nuevas.' },
      { id: 'f2-presupuesto', title: '1 comisión por día en cada una, durante 2 días' },
      { id: 'f2-decide', title: 'Evalúa cada campaña por separado: 3 ventas o más avanza, menos de 3 pausa' },
    ],
  },
  {
    id: 'fase3',
    title: 'Fase 3 · Escala (día 5 en adelante)',
    items: [
      { id: 'f3-duplica', title: 'Duplica el formato ganador de 6 a 10 veces' },
      { id: 'f3-presupuesto', title: '3 comisiones por día en cada copia' },
      { id: 'f3-ajusta', title: 'Cada día, por campaña: cumplió la meta sube 10% a 30%; no cumplió baja 10% a 20%; 3 a 5 días seguidos sin cumplir, pausa' },
    ],
  },
];

const TOTAL = GROUPS.reduce((n, g) => n + g.items.length, 0);

const CHANGE = 'mva-playbook-change';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(CHANGE, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(CHANGE, callback);
  };
}

function readStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function money(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: value < 100 ? 2 : 0 }).format(value);
}

function parseNumber(text: string) {
  const n = Number(text.replace(/[^0-9.,]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

const VERDICT_STYLE: Record<Verdict, { label: string; box: string; badge: string }> = {
  avanza: { label: 'Avanza', box: 'border-emerald-500 bg-emerald-500/10', badge: 'bg-emerald-600' },
  aumenta: { label: 'Aumenta', box: 'border-blue-500 bg-blue-500/10', badge: 'bg-blue-600' },
  reduce: { label: 'Reduce', box: 'border-amber-500 bg-amber-500/10', badge: 'bg-amber-600' },
  pausa: { label: 'Pausa', box: 'border-red-500 bg-red-500/10', badge: 'bg-red-600' },
};

const PHASES = [
  { n: 1, name: 'Prueba', days: 'Días 1 y 2', color: 'border-blue-500', tag: 'bg-blue-600' },
  { n: 2, name: 'Preescala', days: 'Días 3 y 4', color: 'border-amber-500', tag: 'bg-amber-600' },
  { n: 3, name: 'Escala', days: 'Día 5 en adelante', color: 'border-emerald-500', tag: 'bg-emerald-600' },
] as const;

type Tab = 'presupuesto' | 'checklist' | 'decision';

function BigField({
  label,
  hint,
  value,
  onChange,
  placeholder,
  prefix = '$',
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  prefix?: string;
}) {
  return (
    <label className="block">
      <span className="block text-[14px] font-semibold text-[var(--text)]">{label}</span>
      {hint && <span className="block text-[13px] text-[var(--text-muted)]">{hint}</span>}
      <span className="mt-2 flex h-14 items-center rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 transition focus-within:border-[var(--brand)]">
        {prefix && <span className="text-[20px] font-semibold text-[var(--text-muted)]">{prefix}</span>}
        <input
          inputMode="decimal"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent px-2 text-[20px] font-bold text-[var(--text)] outline-none placeholder:font-medium placeholder:text-[var(--text-faint)]"
        />
      </span>
    </label>
  );
}

export function TrafficPlaybook({ storageKey, defaultCommission, maxCac }: { storageKey: string; defaultCommission: number; maxCac: number }) {
  const [tab, setTab] = useState<Tab>('presupuesto');
  const [invest, setInvest] = useState('');
  const [commissionText, setCommissionText] = useState(String(Math.round(defaultCommission * 100) / 100));
  const [phase, setPhase] = useState<1 | 2 | 3>(1);
  const [sales, setSales] = useState('');
  const [spend, setSpend] = useState('');
  const [missed, setMissed] = useState('0');
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const raw = useSyncExternalStore(subscribe, () => readStorage(storageKey), () => '');
  const done = useMemo(() => {
    try {
      return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set<string>();
    }
  }, [raw]);

  function toggle(id: string) {
    const next = new Set(done);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      // navegador sem armazenamento: o checklist só não fica salvo
    }
    window.dispatchEvent(new Event(CHANGE));
  }

  const commission = parseNumber(commissionText);
  const investValue = parseNumber(invest);
  const plan = budgetPlan(investValue, commission);
  const b = plan.budget;

  const decision =
    sales.trim() === ''
      ? null
      : phase === 3
        ? spend.trim() === ''
          ? null
          : decideScale({ spend: parseNumber(spend), sales: parseNumber(sales), daysMissed: parseNumber(missed), maxCac })
        : decideTest(phase, parseNumber(sales));

  const progress = Math.round((done.size / TOTAL) * 100);
  // grupo aberto: o que a pessoa escolheu ou o primeiro ainda incompleto
  const currentGroup = openGroup ?? GROUPS.find((g) => g.items.some((i) => !done.has(i.id)))?.id ?? null;

  const phaseRows = [
    { daily: b.testDaily, unit: 'por día, por anuncio', total: `2 días = ${money(b.testTotal)} por anuncio`, goal: '2 ventas o más en 2 días' },
    { daily: b.preDaily, unit: `por día (3 campañas de ${money(b.preDailyEach)})`, total: `2 días = ${money(b.preTotal)}`, goal: '3 ventas o más en cada campaña' },
    {
      daily: b.scaleDailyEach,
      unit: 'por día, por campaña',
      total: `6 a 10 campañas = ${money(b.scaleDailyMin)} a ${money(b.scaleDailyMax)} por día`,
      goal: `CAC igual o menor a ${money(maxCac)}`,
    },
  ];

  const tabs: Array<{ id: Tab; label: string; icon: string }> = [
    { id: 'presupuesto', label: 'Presupuesto', icon: '💰' },
    { id: 'checklist', label: `Checklist ${done.size}/${TOTAL}`, icon: '✅' },
    { id: 'decision', label: '¿Qué hago?', icon: '🚦' },
  ];

  return (
    <section className="overflow-hidden rounded-[24px] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)]">
      <div className="bg-[image:var(--sidebar-bg)] px-5 py-5 text-white sm:px-6">
        <p className="text-[12px] font-bold uppercase tracking-wider text-white/70">Meta Ads · Playbook para afiliados</p>
        <h3 className="mt-1 font-display text-[22px] font-semibold leading-tight">Plan de tráfico del MVA</h3>
        <p className="mt-1 text-[14px] text-white/80">Calcula tu presupuesto, sigue tu checklist y decide qué hacer con cada campaña.</p>
      </div>

      <div className="p-4 sm:p-6">
        <div role="tablist" className="grid grid-cols-3 gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-3 text-[13.5px] font-semibold transition sm:flex-row sm:gap-2 sm:text-[15px] ${
                tab === t.id
                  ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                  : 'border-[var(--border-strong)] text-[var(--text)] hover:border-[var(--brand)]'
              }`}
            >
              <span aria-hidden className="text-[18px]">
                {t.icon}
              </span>
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'presupuesto' && (
          <div className="mt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <BigField label="¿Cuánto tienes para invertir?" hint="Dinero para anuncios, en dólares" value={invest} onChange={setInvest} placeholder="Ej.: 300" />
              <BigField label="Tu comisión por venta" hint="Ya viene llenada; cámbiala si es otra" value={commissionText} onChange={setCommissionText} />
            </div>

            {investValue > 0 && commission > 0 && (
              <div
                className={`mt-5 rounded-2xl border-2 p-5 ${plan.testsWithAll === 0 ? 'border-amber-500 bg-amber-500/10' : 'border-emerald-500 bg-emerald-500/10'}`}
              >
                {plan.testsWithAll === 0 ? (
                  <>
                    <p className="text-[15px] font-semibold text-[var(--text)]">Todavía no alcanza para probar un anuncio</p>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-[var(--text)]">
                      Cada prueba cuesta {money(b.testTotal)}. Lo ideal es juntar <strong>{money(plan.minimumToStart)}</strong>: una prueba más la preescala.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[14px] font-semibold text-[var(--text-muted)]">Con {money(investValue)} puedes probar</p>
                    <p className="font-display text-[34px] font-bold leading-tight text-[var(--text)]">
                      {plan.coversPreScale ? plan.testsKeepingPreScale : plan.testsWithAll} {(plan.coversPreScale ? plan.testsKeepingPreScale : plan.testsWithAll) === 1 ? 'anuncio' : 'anuncios'}
                    </p>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-[var(--text)]">
                      {plan.coversPreScale
                        ? `Y todavía guardas ${money(b.preTotal)} para la preescala del anuncio que venda.`
                        : `Para tener también la preescala lista, lo ideal es juntar ${money(plan.minimumToStart)}.`}
                    </p>
                  </>
                )}
              </div>
            )}

            {commission > 0 && (
              <div className="mt-5 grid gap-3 lg:grid-cols-3">
                {PHASES.map((p, i) => (
                  <div key={p.n} className={`rounded-2xl border-2 ${p.color} bg-[var(--bg-elevated)] p-4`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded-lg ${p.tag} px-2.5 py-1 text-[12px] font-bold uppercase tracking-wide text-white`}>Fase {p.n}</span>
                      <span className="text-[13px] font-medium text-[var(--text-muted)]">{p.days}</span>
                    </div>
                    <p className="mt-3 text-[16px] font-semibold text-[var(--text)]">{p.name}</p>
                    <p className="font-display text-[28px] font-bold leading-tight text-[var(--text)]">{money(phaseRows[i].daily)}</p>
                    <p className="text-[14px] text-[var(--text)]">{phaseRows[i].unit}</p>
                    <p className="mt-2 text-[13.5px] text-[var(--text-muted)]">{phaseRows[i].total}</p>
                    <p className="mt-3 border-t border-[var(--border-strong)] pt-3 text-[13.5px] text-[var(--text)]">
                      <strong>Meta:</strong> {phaseRows[i].goal}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[var(--brand)] p-4 text-white">
              <span aria-hidden className="text-[22px]">
                🎯
              </span>
              <p className="text-[14.5px] leading-relaxed">
                <strong>Tu CAC máximo en el MVA: {money(maxCac)} por venta.</strong> En promedio, es lo máximo que deberías invertir en anuncios para traer UNA venta.
              </p>
            </div>
          </div>
        )}

        {tab === 'checklist' && (
          <div className="mt-6">
            <div className="flex items-end justify-between gap-3">
              <p className="text-[16px] font-semibold text-[var(--text)]">Tu avance</p>
              <p className="text-[15px] font-bold text-[var(--text)]">
                {done.size} de {TOTAL} <span className="font-medium text-[var(--text-muted)]">· {progress}%</span>
              </p>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--bg-sunken)] ring-1 ring-[var(--border-strong)]">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
            </div>

            <ol className="mt-5 flex flex-col gap-3">
              {GROUPS.map((group, index) => {
                const count = group.items.filter((i) => done.has(i.id)).length;
                const complete = count === group.items.length;
                const open = currentGroup === group.id;
                return (
                  <li key={group.id} className={`rounded-2xl border-2 ${open ? 'border-[var(--brand)]' : 'border-[var(--border-strong)]'}`}>
                    <button
                      type="button"
                      onClick={() => setOpenGroup(open ? '' : group.id)}
                      aria-expanded={open}
                      className="flex w-full items-center gap-3 px-4 py-4 text-left"
                    >
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] font-bold ${
                          complete ? 'bg-emerald-500 text-white' : 'bg-[var(--bg-sunken)] text-[var(--text)] ring-1 ring-[var(--border-strong)]'
                        }`}
                      >
                        {complete ? '✓' : index + 1}
                      </span>
                      <span className="min-w-0 flex-1 text-[15.5px] font-semibold text-[var(--text)]">{group.title}</span>
                      <span className="shrink-0 rounded-full bg-[var(--bg-sunken)] px-2.5 py-1 text-[13px] font-semibold text-[var(--text)]">
                        {count}/{group.items.length}
                      </span>
                      <span aria-hidden className={`shrink-0 text-[var(--text-muted)] transition ${open ? 'rotate-180' : ''}`}>
                        ▾
                      </span>
                    </button>

                    {open && (
                      <ul className="flex flex-col gap-2 px-3 pb-3">
                        {group.items.map((item) => {
                          const checked = done.has(item.id);
                          return (
                            <li key={item.id}>
                              <label
                                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition ${
                                  checked ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-[var(--border-strong)] hover:border-[var(--brand)]'
                                }`}
                              >
                                <input type="checkbox" checked={checked} onChange={() => toggle(item.id)} className="peer sr-only" />
                                <span
                                  aria-hidden
                                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 text-[14px] font-bold text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--brand)] ${
                                    checked ? 'border-emerald-500 bg-emerald-500' : 'border-[var(--text-faint)] bg-[var(--bg-elevated)]'
                                  }`}
                                >
                                  {checked ? '✓' : ''}
                                </span>
                                <span className="min-w-0">
                                  <span className={`block text-[15px] font-semibold ${checked ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text)]'}`}>
                                    {item.title}
                                  </span>
                                  {item.detail && <span className="mt-0.5 block text-[14px] leading-snug text-[var(--text-muted)]">{item.detail}</span>}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border-2 border-emerald-500 p-4">
                <p className="text-[13px] font-bold uppercase tracking-wide text-emerald-600">Mejores países</p>
                <p className="mt-1 text-[14px] text-[var(--text)]">Perú, EE. UU., México, Canadá, España, Ecuador y Bolivia</p>
              </div>
              <div className="rounded-2xl border-2 border-amber-500 p-4">
                <p className="text-[13px] font-bold uppercase tracking-wide text-amber-600">Intermedios</p>
                <p className="mt-1 text-[14px] text-[var(--text)]">Puerto Rico, Rep. Dominicana, Italia, Guatemala, Honduras, Nicaragua y Argentina</p>
              </div>
              <div className="rounded-2xl border-2 border-red-500 p-4">
                <p className="text-[13px] font-bold uppercase tracking-wide text-red-600">Excluir</p>
                <p className="mt-1 text-[14px] text-[var(--text)]">Chile, Venezuela, Taiwán, Singapur e India</p>
              </div>
            </div>
            <p className="mt-3 text-[13px] text-[var(--text-muted)]">Tu checklist queda guardado en este navegador.</p>
          </div>
        )}

        {tab === 'decision' && (
          <div className="mt-6">
            <p className="text-[16px] font-semibold text-[var(--text)]">¿En qué fase está tu campaña?</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {PHASES.map((p) => (
                <button
                  key={p.n}
                  type="button"
                  onClick={() => setPhase(p.n)}
                  aria-pressed={phase === p.n}
                  className={`rounded-2xl border-2 px-2 py-3 text-center transition ${
                    phase === p.n ? `${p.color} ${p.tag} text-white` : 'border-[var(--border-strong)] text-[var(--text)] hover:border-[var(--brand)]'
                  }`}
                >
                  <span className="block text-[12px] font-bold uppercase tracking-wide opacity-80">Fase {p.n}</span>
                  <span className="block text-[15px] font-semibold">{p.name}</span>
                </button>
              ))}
            </div>

            <div className={`mt-5 grid gap-4 ${phase === 3 ? 'sm:grid-cols-3' : 'sm:max-w-[360px]'}`}>
              {phase === 3 && <BigField label="Gasto de ayer" hint="En esta campaña" value={spend} onChange={setSpend} placeholder="0" />}
              <BigField
                label={phase === 3 ? 'Ventas de ayer' : 'Ventas en los 2 días'}
                hint={phase === 2 ? 'De una campaña' : phase === 1 ? 'De esta campaña' : 'En esta campaña'}
                value={sales}
                onChange={setSales}
                placeholder="0"
                prefix=""
              />
              {phase === 3 && <BigField label="Días seguidos sin cumplir" hint="Antes de ayer" value={missed} onChange={setMissed} prefix="" />}
            </div>

            {decision ? (
              <div className={`mt-5 rounded-2xl border-2 p-5 ${VERDICT_STYLE[decision.verdict].box}`}>
                <span className={`inline-block rounded-xl px-4 py-1.5 text-[18px] font-bold uppercase tracking-wide text-white ${VERDICT_STYLE[decision.verdict].badge}`}>
                  {VERDICT_STYLE[decision.verdict].label}
                </span>
                <p className="mt-3 text-[16px] font-medium leading-relaxed text-[var(--text)]">{decision.detail}</p>
                {phase === 3 && (
                  <p className="mt-1 text-[14px] text-[var(--text-muted)]">
                    CAC de ayer: {parseNumber(sales) > 0 ? money(parseNumber(spend) / parseNumber(sales)) : 'sin ventas'} · máximo {money(maxCac)}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-5 rounded-2xl bg-[var(--bg-sunken)] p-4 text-[14.5px] text-[var(--text)]">
                {phase === 1 && 'Meta: 2 ventas o más en 2 días para avanzar a la preescala.'}
                {phase === 2 && 'Meta: 3 ventas o más en 2 días, en cada campaña por separado.'}
                {phase === 3 && `Meta: vender con un CAC igual o menor a ${money(maxCac)}. Llena el gasto y las ventas de ayer.`}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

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

const VERDICT_STYLE: Record<Verdict, { label: string; className: string }> = {
  avanza: { label: 'Avanza', className: 'bg-emerald-600 text-white' },
  aumenta: { label: 'Aumenta', className: 'bg-blue-600 text-white' },
  reduce: { label: 'Reduce', className: 'bg-amber-600 text-white' },
  pausa: { label: 'Pausa', className: 'bg-red-600 text-white' },
};

function NumberField({ label, value, onChange, prefix = '$' }: { label: string; value: string; onChange: (v: string) => void; prefix?: string }) {
  return (
    <label className="block">
      <span className="text-[12px] font-semibold text-[var(--text-muted)]">{label}</span>
      <span className="mt-1 flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 focus-within:border-[var(--brand)]">
        {prefix && <span className="text-[14px] text-[var(--text-faint)]">{prefix}</span>}
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent px-1.5 py-2.5 text-[15px] font-semibold text-[var(--text)] outline-none"
        />
      </span>
    </label>
  );
}

export function TrafficPlaybook({ storageKey, defaultCommission, maxCac }: { storageKey: string; defaultCommission: number; maxCac: number }) {
  const [invest, setInvest] = useState('');
  const [commissionText, setCommissionText] = useState(String(Math.round(defaultCommission * 100) / 100));
  const [phase, setPhase] = useState<1 | 2 | 3>(1);
  const [sales, setSales] = useState('');
  const [spend, setSpend] = useState('');
  const [missed, setMissed] = useState('0');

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

  return (
    <section className="rounded-[24px] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand)]">Meta Ads · Playbook para afiliados</p>
      <h3 className="mt-1 font-display text-[19px] font-semibold text-[var(--text)]">Plan de tráfico del MVA</h3>
      <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
        Calcula tu presupuesto, sigue tu checklist y decide qué hacer con cada campaña. Es el mismo paso a paso de las clases.
      </p>

      {/* Calculadora */}
      <div className="mt-5 rounded-[18px] border border-[var(--border)] bg-[var(--bg)] p-4">
        <p className="text-[14px] font-semibold text-[var(--text)]">1. ¿Cuánto tienes para invertir?</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <NumberField label="Dinero para anuncios (USD)" value={invest} onChange={setInvest} />
          <NumberField label="Tu comisión por venta (USD)" value={commissionText} onChange={setCommissionText} />
        </div>

        {commission > 0 && (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[14px] border-t-4 border-blue-600 bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-blue-600">Fase 1 · Prueba</p>
                <p className="mt-1 text-[18px] font-bold text-[var(--text)]">{money(b.testDaily)}/día</p>
                <p className="text-[12px] text-[var(--text-muted)]">por anuncio · 2 días = {money(b.testTotal)}</p>
              </div>
              <div className="rounded-[14px] border-t-4 border-amber-600 bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Fase 2 · Preescala</p>
                <p className="mt-1 text-[18px] font-bold text-[var(--text)]">{money(b.preDaily)}/día</p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  3 campañas de {money(b.preDailyEach)} · 2 días = {money(b.preTotal)}
                </p>
              </div>
              <div className="rounded-[14px] border-t-4 border-emerald-600 bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Fase 3 · Escala</p>
                <p className="mt-1 text-[18px] font-bold text-[var(--text)]">{money(b.scaleDailyEach)}/día</p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  por campaña · 6 a 10 campañas = {money(b.scaleDailyMin)} a {money(b.scaleDailyMax)}/día
                </p>
              </div>
            </div>

            {investValue > 0 && (
              <div
                className={`mt-3 rounded-[14px] px-4 py-3 text-[13.5px] leading-relaxed ${
                  plan.coversPreScale ? 'bg-[var(--money-soft)] text-[var(--text)]' : 'bg-amber-500/10 text-[var(--text)]'
                }`}
              >
                {plan.testsWithAll === 0 ? (
                  <>
                    Con {money(investValue)} todavía no alcanza para probar un anuncio. Necesitas {money(b.testTotal)} para la prueba y lo ideal es
                    juntar <strong>{money(plan.minimumToStart)}</strong>, para tener también la preescala lista.
                  </>
                ) : plan.coversPreScale ? (
                  <>
                    Con {money(investValue)} puedes probar <strong>{plan.testsKeepingPreScale} {plan.testsKeepingPreScale === 1 ? 'anuncio' : 'anuncios'}</strong> y
                    todavía guardar {money(b.preTotal)} para la preescala del que venda.
                  </>
                ) : (
                  <>
                    Con {money(investValue)} puedes probar <strong>{plan.testsWithAll} {plan.testsWithAll === 1 ? 'anuncio' : 'anuncios'}</strong>. Para tener también la
                    preescala lista, lo ideal es juntar {money(plan.minimumToStart)}.
                  </>
                )}
              </div>
            )}
          </>
        )}

        <p className="mt-3 text-[12.5px] text-[var(--text-muted)]">
          <strong className="text-[var(--text)]">Tu CAC máximo en el MVA: {money(maxCac)} por venta.</strong> En promedio, es lo máximo que deberías invertir en
          anuncios para traer UNA venta.
        </p>
      </div>

      {/* Semáforo */}
      <div className="mt-4 rounded-[18px] border border-[var(--border)] bg-[var(--bg)] p-4">
        <p className="text-[14px] font-semibold text-[var(--text)]">2. ¿Qué hago con mi campaña?</p>
        <div className="mt-3 flex flex-wrap gap-1 rounded-xl bg-[var(--bg-sunken)] p-1">
          {(
            [
              [1, 'Fase 1 · Prueba'],
              [2, 'Fase 2 · Preescala'],
              [3, 'Fase 3 · Escala'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setPhase(value)}
              aria-pressed={phase === value}
              className={`flex-1 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition ${
                phase === value ? 'bg-[var(--brand)] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={`mt-3 grid gap-3 ${phase === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {phase === 3 && <NumberField label="Gasto de ayer en esta campaña" value={spend} onChange={setSpend} />}
          <NumberField
            label={phase === 3 ? 'Ventas de ayer' : 'Ventas en los 2 días'}
            value={sales}
            onChange={setSales}
            prefix=""
          />
          {phase === 3 && (
            <NumberField label="Días seguidos sin cumplir (antes de ayer)" value={missed} onChange={setMissed} prefix="" />
          )}
        </div>

        {decision ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--bg-elevated)] px-4 py-3">
            <span className={`rounded-lg px-3 py-1 text-[12px] font-bold uppercase tracking-wide ${VERDICT_STYLE[decision.verdict].className}`}>
              {VERDICT_STYLE[decision.verdict].label}
            </span>
            <p className="min-w-0 flex-1 text-[13.5px] text-[var(--text)]">
              {decision.detail}
              {phase === 3 && (
                <span className="block text-[12px] text-[var(--text-muted)]">
                  CAC de ayer: {parseNumber(sales) > 0 ? money(parseNumber(spend) / parseNumber(sales)) : 'sin ventas'} · máximo {money(maxCac)}
                </span>
              )}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-[12.5px] text-[var(--text-faint)]">
            {phase === 1 && 'Meta: 2 ventas o más en 2 días para avanzar.'}
            {phase === 2 && 'Meta: 3 ventas o más en 2 días, en cada campaña por separado.'}
            {phase === 3 && `Meta: vender con un CAC igual o menor a ${money(maxCac)}.`}
          </p>
        )}
      </div>

      {/* Checklist */}
      <div className="mt-4 rounded-[18px] border border-[var(--border)] bg-[var(--bg)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[14px] font-semibold text-[var(--text)]">3. Tu checklist</p>
          <p className="text-[12.5px] font-semibold text-[var(--text-muted)]">
            {done.size} de {TOTAL} · {progress}%
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-sunken)]">
          <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${progress}%` }} />
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {GROUPS.map((group) => {
            const count = group.items.filter((i) => done.has(i.id)).length;
            const complete = count === group.items.length;
            return (
              <details key={group.id} open={!complete} className="group rounded-[14px] bg-[var(--bg-elevated)] px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold text-[var(--text)]">
                    {complete ? '✅ ' : ''}
                    {group.title}
                  </span>
                  <span className="shrink-0 text-[12px] text-[var(--text-faint)]">
                    {count}/{group.items.length}
                  </span>
                </summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-1.5 hover:bg-[var(--bg)]">
                        <input
                          type="checkbox"
                          checked={done.has(item.id)}
                          onChange={() => toggle(item.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
                        />
                        <span className="min-w-0">
                          <span className={`block text-[13.5px] ${done.has(item.id) ? 'text-[var(--text-faint)] line-through' : 'text-[var(--text)]'}`}>
                            {item.title}
                          </span>
                          {item.detail && <span className="block text-[12px] text-[var(--text-muted)]">{item.detail}</span>}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </div>

        <p className="mt-3 text-[12px] text-[var(--text-faint)]">
          Mejores países: Perú, EE. UU., México, Canadá, España, Ecuador y Bolivia. Intermedios: Puerto Rico, República Dominicana, Italia, Guatemala,
          Honduras, Nicaragua y Argentina. Tu checklist queda guardado en este navegador.
        </p>
      </div>
    </section>
  );
}

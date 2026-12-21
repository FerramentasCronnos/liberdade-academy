'use client';

import { useActionState } from 'react';
import { setManualSales, type AdminState } from '@/app/(app)/admin/actions';
import { totalSales } from '@/lib/domain/ranking-score';

export interface SalesMember {
  id: string;
  name: string;
  email: string;
  salesMade: number;
  salesManual: number;
}

const field =
  'rounded-xl border border-[var(--border)] bg-[var(--bg-sunken)] px-3.5 py-2.5 text-[14px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-faint)] focus:border-[var(--brand)]';

/** Vendas do Ranking informadas à mão: as de checkouts sem integração. */
export function ManualSalesForm({ members }: { members: SalesMember[] }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(setManualSales, {});
  const sellers = members.filter((m) => totalSales(m) > 0).sort((a, b) => totalSales(b) - totalSales(a));

  return (
    <section className="mt-6 rounded-[22px] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
      <h2 className="font-display text-[16px] font-semibold text-[var(--text)]">Ventas del Ranking</h2>
      <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
        Agrega las ventas hechas fuera de Hotmart; se suman a las de Hotmart. El número reemplaza al anterior, así que
        escribe el total fuera de Hotmart. Con 0 se borra.
      </p>

      <form action={action} className="mt-4 flex flex-wrap items-center gap-2">
        <input
          name="member"
          list="ranking-members"
          required
          autoComplete="off"
          placeholder="Busca por nombre o correo"
          aria-label="Miembro"
          className={`${field} min-w-0 flex-1 basis-60`}
        />
        <datalist id="ranking-members">
          {members.map((m) => (
            <option key={m.id} value={`${m.name} <${m.email}>`} />
          ))}
        </datalist>
        <input
          name="sales"
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          step={1}
          required
          placeholder="Ventas"
          aria-label="Ventas fuera de Hotmart"
          className={`${field} w-28`}
        />
        <button
          type="submit"
          disabled={pending}
          className="shrink-0 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-[var(--brand-hover)] disabled:opacity-60"
        >
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
      </form>

      {state.error && (
        <p role="alert" className="mt-2 text-[12.5px] font-medium text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state.ok && <p className="mt-2 text-[12.5px] font-medium text-[var(--money)]">{state.ok}</p>}

      {sellers.length > 0 && (
        <ul className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)] text-[13px]">
          {sellers.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[var(--text)]">
                {m.name} <span className="text-[var(--text-faint)]">{m.email}</span>
              </span>
              <span className="shrink-0 text-[12px] text-[var(--text-faint)]">
                Hotmart {m.salesMade} · fuera {m.salesManual}
              </span>
              <strong className="shrink-0 text-[var(--brand)]">{totalSales(m)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

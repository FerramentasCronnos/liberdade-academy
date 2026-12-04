import { redirect } from 'next/navigation';
import { getCurrentUser, getUserId } from '@/lib/session';
import { PageHeader } from '@/components/page-header';
import { ProductCard } from '@/components/product-card';
import { CATALOG_REGION, toProduct } from '@/lib/api';
import { listProducts } from '@/lib/queries';
import { canSeeSupplementOffers, upgradeFor } from '@/lib/purchase-tier';
import type { Product } from '@/lib/types';

export const metadata = { title: 'Bank Offers · MVA' };

/**
 * Bank Offers: os suplementos próprios da rede (categoria "saude").
 * Só Franquia, Golden e admin veem; quem tem só o MVA recebe o convite da Franquia.
 */
export default async function Page() {
  if (!(await getUserId())) redirect('/login');
  const viewer = await getCurrentUser();
  const allowed = canSeeSupplementOffers(viewer);

  let products: Product[] = [];
  let error: string | null = null;
  if (allowed) {
    try {
      products = (
        await listProducts({ region: CATALOG_REGION, includeDraftBankOffers: Boolean(viewer?.isAdmin), onlySupplementOffers: true })
      ).map(toProduct);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Falló la carga de las ofertas.';
    }
  }

  const upgrade = upgradeFor('main');

  return (
    <>
      <PageHeader title="Bank Offers" subtitle="Suplementos de la red, exclusivos para Franquicia y Golden Ticket" />

      <div className="px-5 pb-12 pt-2 sm:px-8">
        {!allowed ? (
          <div className="mx-auto max-w-[640px] rounded-[24px] bg-[var(--bg-elevated)] p-8 text-center shadow-[var(--shadow-soft)]">
            <span className="inline-flex rounded-full bg-[var(--violet-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--brand)]">
              Franquicia y Golden Ticket
            </span>
            <h2 className="mt-4 font-display text-[22px] font-semibold text-[var(--text)]">
              Las Bank Offers son exclusivas
            </h2>
            <p className="mt-2 text-[14px] text-[var(--text-muted)]">
              Los suplementos de la red, con comisión fija por venta, están liberados para quien tiene la Franquicia o el Golden Ticket.
            </p>
            {upgrade.url && (
              <a
                href={upgrade.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center justify-center rounded-2xl bg-emerald-600 px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-emerald-700"
              >
                {upgrade.label}
              </a>
            )}
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-[var(--bg-elevated)] px-4 py-3 text-[13.5px] text-[var(--text-muted)] shadow-[var(--shadow-soft)]">
            No pude cargar las ofertas ({error}).
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 py-16 text-center">
            <p className="font-display text-lg font-semibold text-[var(--text)]">Sin ofertas por ahora</p>
            <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">Las nuevas Bank Offers aparecerán aquí.</p>
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

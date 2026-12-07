import { redirect } from 'next/navigation';
import { getCurrentUser, getUserId } from '@/lib/session';
import { PageHeader } from '@/components/page-header';
import { ProductCard } from '@/components/product-card';
import { LockedOfferCard } from '@/components/locked-offer-card';
import { CATALOG_REGION, formatCommissionRange, formatPriceRange, toProduct } from '@/lib/api';
import { listProducts } from '@/lib/queries';
import { canSeeSupplementOffers, franquiciaOfferUrl } from '@/lib/purchase-tier';
import type { Product } from '@/lib/types';

/** Comissão como o cartão normal mostra (valor fixo ou % do preço). */
function commissionLabel(p: Product): string | null {
  if (p.commissionAmount != null) return formatPriceRange(p.commissionAmount, p.commissionAmountMax, p.currency);
  const rate = p.commission ?? p.commissionEstimated;
  if (p.commissionValue != null && rate != null) return formatCommissionRange(p.price, p.priceMax, rate, p.currency);
  return null;
}

export const metadata = { title: 'Bank Offers · MVA' };

/**
 * Bank Offers: os suplementos próprios da rede (categoria "saude").
 * Franquia, Golden e admin veem tudo. Quem tem só o MVA vê as mesmas ofertas borradas, só com a comissão e o botão
 * da Franquia (UTM com a oferta).
 */
export default async function Page() {
  if (!(await getUserId())) redirect('/login');
  const viewer = await getCurrentUser();
  const allowed = canSeeSupplementOffers(viewer);

  let products: Product[] = [];
  let error: string | null = null;
  try {
    products = (
      await listProducts({ region: CATALOG_REGION, includeDraftBankOffers: allowed && Boolean(viewer?.isAdmin), onlySupplementOffers: true })
    ).map(toProduct);
  } catch (e) {
    error = e instanceof Error ? e.message : 'Falló la carga de las ofertas.';
  }

  return (
    <>
      <PageHeader title="Bank Offers" subtitle="Suplementos de la red, exclusivos para Franquicia y Golden Ticket" />

      <div className="px-5 pb-12 pt-2 sm:px-8">
        {!allowed && (
          <div className="mb-5 flex flex-col items-start gap-3 rounded-[22px] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-[17px] font-semibold text-[var(--text)]">Estas ofertas son exclusivas de la Franquicia</p>
              <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
                Suplementos de la red con comisión fija por venta. Con la Franquicia (o el Golden Ticket) se desbloquean todas.
              </p>
            </div>
            <a
              href={franquiciaOfferUrl('bank_offers_banner')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center rounded-2xl bg-emerald-600 px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-emerald-700"
            >
              Quiero la Franquicia
            </a>
          </div>
        )}
        {error ? (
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
            {products.map((product) =>
              allowed ? (
                <ProductCard key={product.id} product={product} />
              ) : (
                <LockedOfferCard
                  key={product.id}
                  image={product.image}
                  commission={commissionLabel(product)}
                  href={franquiciaOfferUrl(product.externalId || product.id)}
                />
              ),
            )}
          </div>
        )}
      </div>
    </>
  );
}

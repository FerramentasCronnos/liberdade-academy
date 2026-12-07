import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getCurrentUser, getUserId } from '@/lib/session';
import { formatCommissionRange, formatCompact, formatPriceRange, toProduct } from '@/lib/api';
import { getProduct, listProductVideos } from '@/lib/queries';
import { CATEGORY_LABEL, MARKETPLACE_BY_ID } from '@/lib/types';
import { PageHeader } from '@/components/page-header';
import { CopyLinkButton } from '@/components/copy-link-button';
import { ProductVideos } from '@/components/product-videos';
import { BankOfferResources } from '@/components/bank-offer-resources';
import { AffiliateLinksCard, affiliatePlatform } from '@/components/affiliate-links-card';
import { presellLinks } from '@/lib/presell-link';
import { canSeeSupplementOffers, isSupplementOffer } from '@/lib/purchase-tier';
import { ProductGallery } from '@/components/product-gallery';
import { TrafficPlaybook } from '@/components/traffic-playbook';
import { UpsellAffiliateBlock, type UpsellOffer } from '@/components/upsell-affiliate-block';
import { prisma } from '@/lib/db';
import { MAX_CAC } from '@/lib/traffic-plan';
import { ProductMetrics } from '@/components/product-metrics';
import { ProductTimeline, ProductTimelineTeaser } from '@/components/product-timeline';
import { productTimeline } from '@/lib/product-timeline';
import {
  IconArrowLeft,
  IconExternal,
  IconStar,
  IconStore,
  IconTruck,
} from '@/components/icons';

// Next 16: params é uma Promise e precisa de await.
type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ tab?: string | string[] }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { id } = await params;
  const product = await getProduct(id).catch(() => null);
  return { title: product ? `${product.name} · MVA` : 'Producto' };
}

/** Upsells do MVA (Franquicia e Golden Ticket) cadastrados como Bank Offers, para o bloco "Gana también en los upsells". */
const MVA_UPSELLS = ['franquicia', 'golden-ticket'];

async function mvaUpsells(): Promise<UpsellOffer[]> {
  const rows = await prisma.product
    .findMany({
      where: { provider: 'bank_offers', externalId: { in: MVA_UPSELLS }, active: true },
      select: { id: true, externalId: true, name: true, image: true, price: true, commission: true, resources: true },
    })
    .catch(() => []);
  return rows
    .sort((a, b) => MVA_UPSELLS.indexOf(a.externalId ?? '') - MVA_UPSELLS.indexOf(b.externalId ?? ''))
    .map((r) => ({
      id: r.id,
      name: r.name,
      image: r.image,
      price: r.price,
      commission: r.commission ?? 0,
      affiliateUrl: (r.resources as Array<{ kind: string; url: string }> | null)?.find((x) => x.kind === 'affiliate')?.url,
    }));
}

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const userId = await getUserId();
  if (!userId) redirect('/login');
  const viewer = await getCurrentUser();

  const { id } = await params;
  const raw = await getProduct(id).catch(() => null);
  if (!raw) notFound();
  // Bank Offer em rascunho: só o admin abre (a lista já esconde dos demais)
  if (raw.marketplace === 'bank_offers' && !raw.active && !viewer?.isAdmin) notFound();
  // Suplementos das Bank Offers: só Franquia, Golden e admin (a lista já esconde dos demais)
  if (isSupplementOffer(raw) && !canSeeSupplementOffers(viewer)) notFound();
  const product = toProduct(raw);
  const videos = await listProductVideos(product.id);
  const upsells = product.marketplace === 'bank_offers' && product.externalId === 'mva' ? await mvaUpsells() : [];

  const marketplace = MARKETPLACE_BY_ID[product.marketplace];
  const rate = product.commission ?? product.commissionEstimated;
  const isEstimate = product.commission == null && product.commissionEstimated != null;

  // Aba "Historia y resultados" (só produtos com linha do tempo; rascunho só para o admin)
  const timeline = productTimeline(product.externalId, Boolean(viewer?.isAdmin));
  const tab = timeline && (await searchParams).tab === 'historia' ? 'historia' : 'oferta';
  const baseHref = `/catalogo/${encodeURIComponent(id)}`;

  return (
    <>
      <PageHeader title="Produto" subtitle={marketplace.label} />

      <div className="px-5 pb-12 sm:px-8">
        <Link
          href="/catalogo"
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-muted)] transition hover:text-[var(--text)]"
        >
          <IconArrowLeft className="h-4 w-4" />
          Volver al catálogo
        </Link>

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Coluna principal */}
          <div className="flex flex-col gap-5">
            {timeline && (
              <nav aria-label="Secciones del producto" className="flex gap-1 self-start rounded-2xl bg-[var(--bg-elevated)] p-1 shadow-[var(--shadow-soft)]">
                {(
                  [
                    ['oferta', 'Oferta', baseHref],
                    ['historia', 'Historia y resultados', `${baseHref}?tab=historia`],
                  ] as const
                ).map(([key, label, href]) => (
                  <Link
                    key={key}
                    href={href}
                    scroll={false}
                    aria-current={tab === key ? 'page' : undefined}
                    className={`rounded-xl px-4 py-2 text-[13.5px] font-semibold transition ${
                      tab === key
                        ? 'bg-[var(--brand)] text-white'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-sunken)] hover:text-[var(--text)]'
                    }`}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            )}

            {tab === 'historia' && timeline ? (
              <ProductTimeline timeline={timeline} />
            ) : (
              <>
                <div className="grid gap-5 rounded-[24px] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:grid-cols-[280px_minmax(0,1fr)]">
                  <ProductGallery images={product.images ?? [product.image]} name={product.name} isViral={product.isViral} />

                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white"
                        style={{ backgroundColor: marketplace.color }}
                      >
                        {marketplace.label}
                      </span>
                      <span className="rounded-md bg-[var(--violet-soft)] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[var(--brand)]">
                        {CATEGORY_LABEL[product.category] ?? product.category}
                      </span>
                    </div>

                    <h2 className="font-display text-[22px] font-semibold leading-tight text-[var(--text)]">
                      {product.name}
                    </h2>

                    <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-muted)]">
                      {product.rating > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                          <IconStar className="h-4 w-4 text-[var(--color-gold-400)]" />
                          <strong className="font-semibold text-[var(--text)]">
                            {product.rating.toFixed(1).replace('.', ',')}
                          </strong>
                        </span>
                      )}
                      {product.salesCount > 0 && (
                        <span>{formatCompact(product.salesCount)} vendidos</span>
                      )}
                      {product.tiktokViews != null && (
                        <span>{formatCompact(product.tiktokViews)} views</span>
                      )}
                    </div>

                    <div className="mt-auto">
                      <p className="text-[12.5px] text-[var(--text-faint)]">Precio en el marketplace</p>
                      <p className="font-display text-[30px] font-bold leading-tight tracking-tight text-[var(--text)]">
                        {formatPriceRange(product.price, product.priceMax, product.currency)}
                      </p>
                    </div>
                  </div>
                </div>

                {timeline && <ProductTimelineTeaser timeline={timeline} href={`${baseHref}?tab=historia`} />}

                {upsells.length > 0 && (
                  <UpsellAffiliateBlock mainCommission={product.commissionAmount ?? product.commissionValue ?? 0} offers={upsells} />
                )}

                {product.marketplace === 'bank_offers' && product.externalId && MAX_CAC[product.externalId] != null && (
                  <TrafficPlaybook
                    storageKey={`playbook:${product.externalId}:${userId}`}
                    defaultCommission={product.commissionAmount ?? product.commissionValue ?? 0}
                    maxCac={MAX_CAC[product.externalId]}
                  />
                )}

                {product.marketplace === 'bank_offers' && <BankOfferResources resources={product.resources} />}

                {product.metrics && (
                  <ProductMetrics
                    metrics={product.metrics}
                    currency={product.currency ?? 'USD'}
                    salesCount={product.salesCount}
                    commission={rate ?? undefined}
                  />
                )}

                <ProductVideos videos={videos} currency={product.currency ?? 'USD'} productImage={product.image} />

                <section className="rounded-[24px] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
                  <h3 className="font-display text-[16px] font-semibold text-[var(--text)]">
                    Descripción
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-muted)]">
                    {product.description}
                  </p>
                </section>

                <section className="rounded-[24px] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
                  <h3 className="font-display text-[16px] font-semibold text-[var(--text)]">
                    Proveedor
                  </h3>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--violet-soft)] text-[var(--brand)]">
                      <IconStore className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-semibold text-[var(--text)]">
                        {product.supplier}
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--text-muted)]">
                        <IconTruck className="h-3.5 w-3.5" />
                        {product.supplierShips
                          ? 'Envío directo al cliente — sin stock'
                          : 'Entrega digital'}
                      </p>
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>

          {/* Coluna de ação */}
          <aside className="flex flex-col gap-5">
            <div className="rounded-[24px] bg-[image:var(--sidebar-bg)] p-5 text-white shadow-[var(--shadow-lift)]">
              <p className="text-[12.5px] font-medium uppercase tracking-wider text-white/60">
                Tu comisión
              </p>

              {product.commissionAmount != null ? (
                <>
                  <p className="mt-1 font-display text-[28px] font-bold leading-tight">
                    {formatPriceRange(product.commissionAmount, product.commissionAmountMax, product.currency)}
                  </p>
                  <p className="text-[13.5px] text-white/70">Comisión estimada por venta</p>
                </>
              ) : product.commissionValue != null && rate != null ? (
                <>
                  <p className="mt-1 font-display text-[32px] font-bold leading-tight">
                    {formatCommissionRange(product.price, product.priceMax, rate, product.currency)}
                  </p>
                  <p className="text-[13.5px] text-white/70">
                    {rate}% sobre {formatPriceRange(product.price, product.priceMax, product.currency)}
                  </p>
                  {isEstimate && (
                    <p className="mt-3 rounded-xl bg-white/12 px-3 py-2 text-[11.5px] leading-relaxed text-white/80">
                      Estimación según la tasa configurada de la categoría. TikTok Shop no expone la
                      comisión por producto — confírmala en el Affiliate Center antes de
                      promocionar.
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-2 text-[13.5px] leading-relaxed text-white/75">
                  La fuente no informa la tasa de esta categoría. Configúrala en
                  <code className="mx-1 rounded bg-white/12 px-1">COMMISSION_RATES_BR</code>
                  para mostrarla aquí.
                </p>
              )}
            </div>

            {product.marketplace === 'bank_offers' && (
              <AffiliateLinksCard
                tier={viewer?.purchaseTier ?? 'main'}
                presells={presellLinks(product.externalId)}
                affiliateUrl={product.resources?.find((r) => r.kind === 'affiliate')?.url}
              />
            )}

            <div className="flex flex-col gap-2.5 rounded-[24px] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
              {product.productUrl ? (
                <>
                  <a
                    href={product.productUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-4 py-3 text-[14px] font-semibold text-white transition hover:bg-[var(--brand-hover)]"
                  >
                    {product.marketplace === 'bank_offers' ? 'Ver producto' : `Abrir en ${marketplace.label}`}
                    <IconExternal className="h-4 w-4" />
                  </a>
                  {product.marketplace !== 'bank_offers' && <CopyLinkButton url={product.productUrl} />}
                </>
              ) : (
                <p className="text-[13px] text-[var(--text-muted)]">
                  Este producto no tiene enlace de origen registrado.
                </p>
              )}

              {product.marketplace === 'bank_offers' ? (
                <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-faint)]">
                  Página solo demostrativa: este enlace no lleva tu ID de afiliado.{' '}
                  {product.resources?.some((r) => r.kind === 'affiliate')
                    ? `Vende únicamente con tu enlace de afiliado de ${affiliatePlatform(product.resources.find((r) => r.kind === 'affiliate')!.url)}.`
                    : 'Vende únicamente con el enlace que recibirás por Telegram al solicitar tus enlaces de afiliación.'}
                </p>
              ) : (
                <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-faint)]">
                  El enlace de afiliado con tu código saldrá cuando la integración de credenciales
                  esté lista. Por ahora el botón lleva al producto original.
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/lib/api';
import { IconExternal } from './icons';

export type UpsellOffer = {
  id: string;
  name: string;
  image: string;
  price: number;
  /** Porcentagem da comissão do afiliado. */
  commission: number;
  affiliateUrl?: string;
};

/**
 * Oferta do MVA: convite para o afiliado se afiliar também aos upsells (Franquicia e Golden Ticket) na Hotmart e
 * ganhar a comissão quando o cliente dele comprar o upsell.
 */
export function UpsellAffiliateBlock({ mainCommission, offers }: { mainCommission: number; offers: UpsellOffer[] }) {
  if (offers.length === 0) return null;
  const perOffer = offers.map((o) => (o.price * o.commission) / 100);
  const total = mainCommission + perOffer.reduce((a, b) => a + b, 0);

  return (
    <section className="overflow-hidden rounded-[24px] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)]">
      <div className="bg-[image:var(--sidebar-bg)] px-5 py-5 text-white sm:px-6">
        <p className="text-[12px] font-bold uppercase tracking-wider text-white/70">Aumenta tu margen</p>
        <h3 className="mt-1 font-display text-[22px] font-semibold leading-tight">Gana también en los upsells del MVA</h3>
        <p className="mt-2 max-w-[640px] text-[14.5px] leading-relaxed text-white/85">
          Quien compra el MVA recibe la oferta de la Franquicia y del Golden Ticket. Afíliate también a ellos en Hotmart y recibe tu
          comisión en cada upsell que tu cliente compre, sin gastar un dólar más en anuncios.
        </p>
      </div>

      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 border-emerald-500 bg-emerald-500/10 px-4 py-3">
          <span className="text-[14.5px] text-[var(--text)]">
            Solo el MVA: <strong>{formatPrice(mainCommission, 'USD')}</strong> por cliente
          </span>
          <span aria-hidden className="text-[18px] text-[var(--text-muted)]">
            →
          </span>
          <span className="text-[14.5px] text-[var(--text)]">
            Con los upsells: <strong className="text-[17px]">hasta {formatPrice(total, 'USD')}</strong> por cliente
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {offers.map((offer, i) => (
            <div key={offer.id} className="flex flex-col overflow-hidden rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-elevated)]">
              <div className="relative aspect-square bg-[var(--bg-sunken)]">
                <Image src={offer.image} alt={offer.name} fill sizes="(max-width: 640px) 100vw, 40vw" className="object-cover" unoptimized />
                <span className="absolute left-3 top-3 rounded-lg bg-[var(--brand)] px-2.5 py-1 text-[12px] font-bold uppercase tracking-wide text-white">
                  Upsell {i + 1}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <p className="text-[17px] font-semibold text-[var(--text)]">{offer.name}</p>
                <p className="text-[14px] text-[var(--text-muted)]">Precio: {formatPrice(offer.price, 'USD')}</p>
                <p className="text-[16px] font-bold text-[var(--money)]">
                  Tu comisión: {formatPrice(perOffer[i], 'USD')} <span className="font-semibold opacity-75">({offer.commission}%)</span>
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {offer.affiliateUrl && (
                    <a
                      href={offer.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-[14.5px] font-semibold text-white transition hover:bg-emerald-700"
                    >
                      Afíliate en Hotmart
                      <IconExternal className="h-4 w-4" />
                    </a>
                  )}
                  <Link
                    href={`/catalogo/${encodeURIComponent(offer.id)}`}
                    className="inline-flex items-center justify-center rounded-xl border-2 border-[var(--border-strong)] px-4 py-2.5 text-[14px] font-semibold text-[var(--text)] transition hover:border-[var(--brand)]"
                  >
                    Ver en el catálogo
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 text-[13.5px] leading-relaxed text-[var(--text-muted)]">
          Usa la misma cuenta de Hotmart con la que te afiliaste al MVA. Cuando te aprueben, la comisión del upsell te llega sola cada vez
          que tu cliente lo compre.
        </p>
      </div>
    </section>
  );
}

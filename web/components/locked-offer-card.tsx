import Image from 'next/image';

/**
 * Bank Offer de suplemento para quem não tem Franquia nem Golden: só a foto borrada, a comissão e o botão da
 * Franquia. O nome do produto não chega aqui (nem no HTML).
 */
export function LockedOfferCard({ image, commission, href }: { image: string; commission: string | null; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col overflow-hidden rounded-[22px] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)] transition duration-200 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]"
    >
      <div className="relative m-2 aspect-square overflow-hidden rounded-[16px] bg-[var(--bg-sunken)]">
        <Image
          src={image}
          alt=""
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 20vw"
          className="scale-110 object-cover blur-xl"
          unoptimized
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/25">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--brand)] shadow-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-3.5 w-3.5" aria-hidden>
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            Exclusivo Franquicia
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-1">
        <div aria-hidden className="space-y-1.5 py-0.5 blur-[3px]">
          <div className="h-3.5 w-4/5 rounded bg-[var(--text-faint)]/40" />
          <div className="h-3.5 w-1/2 rounded bg-[var(--text-faint)]/30" />
        </div>

        <div className="mt-auto pt-1">
          <p className="text-[12px] text-[var(--text-faint)]">Comisión por venta</p>
          <p className="text-[19px] font-bold leading-tight tracking-tight text-[var(--money)]">{commission ?? 'Comisión fija'}</p>
        </div>

        <span className="mt-1 inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-center text-[13px] font-semibold text-white transition group-hover:bg-emerald-700">
          Desbloquear con la Franquicia
        </span>
      </div>
    </a>
  );
}

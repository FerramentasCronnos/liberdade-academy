/**
 * Nível de compra do membro nas ofertas próprias (Bank Offers).
 *
 * Decidido pelos nomes dos produtos comprados (Hotmart, Kiwify, Stripe):
 *   main  = só o produto principal (MVA)
 *   up1   = comprou o upsell 1 "Franquia"
 *   up2   = comprou o upsell 2 "Golden Ticket"
 * Cada nível libera o pedido de afiliação do seu próprio link e recebe o
 * convite para o próximo nível (ou a lista de espera da mentoria no topo).
 */
export type PurchaseTier = 'main' | 'up1' | 'up2';

export const PURCHASE_TIERS: PurchaseTier[] = ['main', 'up1', 'up2'];

export function isPurchaseTier(value: unknown): value is PurchaseTier {
  return typeof value === 'string' && (PURCHASE_TIERS as string[]).includes(value);
}

/** Nível que um nome de produto comprado libera (null = produto principal ou outro). */
export function tierOfProduct(product: string): Exclude<PurchaseTier, 'main'> | null {
  const name = product.toLowerCase();
  if (/golden/.test(name)) return 'up2';
  if (/franqui|franchise/.test(name)) return 'up1';
  return null;
}

/** Nível pelas compras; o admin pode fixar um nível à mão (override). */
export function purchaseTier(purchases: string[] | null | undefined, override?: string | null): PurchaseTier {
  if (isPurchaseTier(override)) return override;
  const tiers = (purchases ?? []).map(tierOfProduct);
  if (tiers.includes('up2')) return 'up2';
  if (tiers.includes('up1')) return 'up1';
  return 'main';
}

/** Onde cada nível pede seus links de afiliação (leva ao Telegram). */
export const AFFILIATE_REQUEST_URL: Record<PurchaseTier, string> = {
  main: 'https://lp.theaffiliatecentral.com/Network_MVA',
  up1: 'https://lp.theaffiliatecentral.com/Network_MVA_Franquia',
  up2: 'https://lp.theaffiliatecentral.com/Network_MVA_Golden',
};

/** Próximo passo de cada nível: página de vendas do upsell seguinte ou a lista de espera da mentoria. */
export function upgradeFor(tier: PurchaseTier): { label: string; hint: string; url?: string } {
  if (tier === 'main') {
    return {
      label: 'Aumenta tu comisión con la Franquicia',
      hint: 'Con la Franquicia desbloqueas comisiones mayores en todas las Bank Offers.',
      url: process.env.BANK_OFFERS_VSL_UP1 || undefined,
    };
  }
  if (tier === 'up1') {
    return {
      label: 'Aumenta aún más tu comisión con el Golden Ticket',
      hint: 'El Golden Ticket es el nivel máximo de comisión de la red.',
      url: process.env.BANK_OFFERS_VSL_UP2 || undefined,
    };
  }
  return {
    label: 'Lista de espera de la mentoría',
    hint: 'Como Golden Ticket, tienes prioridad para la mentoría.',
    url: process.env.BANK_OFFERS_MENTORIA_URL || undefined,
  };
}

/**
 * Bank Offers de suplemento (categoria "saude": SodaPeak, MemoHoney etc.) são
 * só para quem comprou a Franquia ou o Golden Ticket. As outras Bank Offers
 * (MVA, Brain IA, InfoApps) seguem liberadas para todos os membros.
 */
export function isSupplementOffer(product: { marketplace?: string | null; category?: string | null }): boolean {
  return product.marketplace === 'bank_offers' && product.category === 'saude';
}

/** Quem pode ver as Bank Offers de suplemento: Franquia, Golden ou admin. */
export function canSeeSupplementOffers(user: { isAdmin?: boolean; purchaseTier?: PurchaseTier } | null | undefined): boolean {
  if (!user) return false;
  return Boolean(user.isAdmin) || user.purchaseTier === 'up1' || user.purchaseTier === 'up2';
}

/** Página de vendas da Franquia usada nas Bank Offers bloqueadas do catálogo. */
export const FRANQUICIA_UPSELL_URL = 'https://ups.s4accelerator.com/?sck=up1s-blanca&ab=a';

/** Link da Franquia com UTM dizendo que veio do catálogo e de qual oferta bloqueada. */
export function franquiciaOfferUrl(offer: string): string {
  const url = new URL(FRANQUICIA_UPSELL_URL);
  url.searchParams.set('utm_source', 'catalogo');
  url.searchParams.set('utm_medium', 'bank_offers');
  url.searchParams.set('utm_campaign', 'franquicia');
  url.searchParams.set('utm_content', offer);
  return url.toString();
}

import { prisma } from '@/lib/db';
import { listAffiliateCommissions, type HotmartStatus } from '@/lib/hotmart';

/**
 * Vendas de afiliado → Ranking.
 *
 * Lê as comissões de AFILIADO da Hotmart (vendas aprovadas e concluídas),
 * guarda uma linha por venda e recalcula User.salesMade pelo e-mail do
 * afiliado. Venda reembolsada/estornada sai. No Ranking, a venda é o que
 * mais pontua (lib/domain/ranking-score.ts). Rodado pelo cron diário e pelo botão "Sincronizar Hotmart" do admin.
 */
export interface AffiliateSalesReport {
  /** Vendas de afiliado gravadas na janela. */
  sales: number;
  /** Vendas removidas por reembolso/estorno. */
  removed: number;
  /** Afiliados com venda que são membros (aparecem no Ranking). */
  sellers: number;
  /** Afiliados com venda cujo e-mail não é de nenhum membro. */
  unmatched: string[];
}

const DAY = 24 * 60 * 60 * 1000;

export async function syncAffiliateSales(days: number): Promise<AffiliateSalesReport> {
  const since = Date.now() - days * DAY;
  const ok: HotmartStatus[] = ['APPROVED', 'COMPLETE'];
  const bad: HotmartStatus[] = ['REFUNDED', 'CHARGEBACK', 'CANCELLED'];

  const approved = (await Promise.all(ok.map((s) => listAffiliateCommissions(s, since)))).flat();
  let sales = 0;
  for (const c of approved) {
    await prisma.affiliateSale.upsert({
      where: { transaction_affiliateEmail: { transaction: c.transaction, affiliateEmail: c.affiliateEmail } },
      create: {
        transaction: c.transaction,
        affiliateEmail: c.affiliateEmail,
        affiliateName: c.affiliateName,
        productName: c.productName,
        commission: c.value,
        currency: c.currency,
      },
      update: { affiliateName: c.affiliateName, productName: c.productName, commission: c.value, currency: c.currency },
    });
    sales += 1;
  }

  let removed = 0;
  for (const status of bad) {
    const refunded = await listAffiliateCommissions(status, since);
    if (!refunded.length) continue;
    const result = await prisma.affiliateSale.deleteMany({
      where: { transaction: { in: [...new Set(refunded.map((c) => c.transaction))] } },
    });
    removed += result.count;
  }

  const counts = await recountSalesMade();
  return { sales, removed, ...counts };
}

/** User.salesMade = vendas de afiliado do e-mail do membro (zera quem não tem). */
async function recountSalesMade(): Promise<{ sellers: number; unmatched: string[] }> {
  const groups = await prisma.affiliateSale.groupBy({
    by: ['affiliateEmail'],
    _count: { _all: true },
    _max: { affiliateName: true },
  });
  const users = await prisma.user.findMany({
    where: { email: { in: groups.map((g) => g.affiliateEmail), mode: 'insensitive' } },
    select: { id: true, email: true },
  });
  const byEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));

  await prisma.user.updateMany({ where: { salesMade: { not: 0 } }, data: { salesMade: 0 } });
  const unmatched: string[] = [];
  let sellers = 0;
  for (const g of groups) {
    const id = byEmail.get(g.affiliateEmail);
    if (!id) {
      unmatched.push(`${g._max.affiliateName || 'sin nombre'} (${g.affiliateEmail})`);
      continue;
    }
    await prisma.user.update({ where: { id }, data: { salesMade: g._count._all } });
    sellers += 1;
  }
  return { sellers, unmatched };
}

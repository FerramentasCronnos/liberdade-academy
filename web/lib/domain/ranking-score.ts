/**
 * Pontos do Ranking, calculados da atividade (não do saldo User.points, que
 * também vem de missões e diminui nos resgates).
 *
 * Interação vale pouco de propósito: a venda é o que mais pesa.
 */
export const RANKING_POINTS = {
  sale: 100,
  post: 3,
  comment: 2,
  likeReceived: 1,
  likeGiven: 1,
} as const;

export interface RankingActivity {
  sales: number;
  posts: number;
  comments: number;
  likesReceived: number;
  likesGiven: number;
}

export function rankingScore(a: RankingActivity) {
  return (
    a.sales * RANKING_POINTS.sale +
    a.posts * RANKING_POINTS.post +
    a.comments * RANKING_POINTS.comment +
    a.likesReceived * RANKING_POINTS.likeReceived +
    a.likesGiven * RANKING_POINTS.likeGiven
  );
}

/** Vendas que valem no Ranking: as da Hotmart mais as de checkouts sem integração, informadas pelo admin. */
export function totalSales(user: { salesMade: number; salesManual: number }) {
  return user.salesMade + user.salesManual;
}

/** Contas que não são de membros: IA, equipe automática, demonstração e simulados. */
const NON_MEMBER_DOMAINS = [
  '@bot.liberdade.academy',
  '@agentes.liberdade.academy',
  '@demo.liberdade.academy',
  '@sim.liberdade.academy',
];

export const realMemberWhere = {
  NOT: NON_MEMBER_DOMAINS.map((domain) => ({ email: { endsWith: domain } })),
};

interface Rankable {
  name: string;
  score: number;
  salesCount: number;
}

/** Mais pontos primeiro; no empate, quem vendeu mais e depois o nome. Sem pontos, fica fora. */
export function sortRanking<T extends Rankable>(users: T[]): T[] {
  return users
    .filter((u) => u.score > 0)
    .sort((a, b) => b.score - a.score || b.salesCount - a.salesCount || a.name.localeCompare(b.name));
}

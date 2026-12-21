import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { getCurrentUser, getUserId } from '@/lib/session';
import { listRanking } from '@/lib/queries';
import { avatarColor, initials } from '@/lib/community';
import { RANKING_POINTS } from '@/lib/domain/ranking-score';
import { formatPoints } from '@/lib/gamification';

export const metadata = { title: 'Ranking · MVA' };

interface RankingUser {
  id: string;
  name: string;
  rank: number;
  score: number;
  salesCount: number;
}

const PODIUM_STYLE = [
  { ring: 'ring-[var(--color-gold-400)]', label: 'bg-[var(--color-gold-400)] text-[var(--color-ink-900)]', size: 'h-20 w-20 sm:h-24 sm:w-24' },
  { ring: 'ring-slate-300', label: 'bg-slate-300 text-slate-800', size: 'h-16 w-16 sm:h-20 sm:w-20' },
  { ring: 'ring-amber-600', label: 'bg-amber-600 text-white', size: 'h-16 w-16 sm:h-20 sm:w-20' },
];

function salesLabel(n: number) {
  return `${n.toLocaleString('es-419')} ${n === 1 ? 'venta' : 'ventas'}`;
}

/** Selo de quem já vendeu: é o destaque do Ranking. */
function SalesBadge({ count }: { count: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--color-gold-400)] px-1.5 py-0.5 sm:px-2 text-[11px] font-bold text-[var(--color-ink-900)]">
      <span aria-hidden>🏆</span> {salesLabel(count)}
    </span>
  );
}

const HOW_TO_SCORE = [
  { label: 'Venta', points: RANKING_POINTS.sale },
  { label: 'Publicación', points: RANKING_POINTS.post },
  { label: 'Comentario', points: RANKING_POINTS.comment },
  { label: 'Like dado', points: RANKING_POINTS.likeGiven },
  { label: 'Like recibido', points: RANKING_POINTS.likeReceived },
];

export default async function RankingPage() {
  if (!(await getUserId())) redirect('/login');

  const [ranking, me] = await Promise.all([
    listRanking().catch(() => [] as RankingUser[]),
    getCurrentUser(),
  ]);
  const podium = ranking.slice(0, 3);
  const rest = ranking.slice(3);

  return (
    <>
      <PageHeader title="Ranking" subtitle="Los que más venden y más participan en la comunidad" />

      <div className="mx-auto max-w-[820px] px-5 pb-12 pt-2 sm:px-8">
        {podium.length > 0 && (
          <div className="flex items-end justify-center gap-2 rounded-[24px] bg-[image:var(--sidebar-bg)] px-2 py-8 text-white sm:px-4 shadow-[var(--shadow-lift)] sm:gap-8">
            {/* 2º à esquerda, 1º ao centro, 3º à direita */}
            {[podium[1], podium[0], podium[2]].filter(Boolean).map((user) => {
              const place = podium.indexOf(user);
              const style = PODIUM_STYLE[place];
              const isFirst = place === 0;

              return (
                <div
                  key={user.id}
                  className={`flex min-w-0 flex-1 flex-col items-center sm:flex-none ${isFirst ? 'order-none -translate-y-3' : ''}`}
                >
                  <span
                    className={`grid ${style.size} place-items-center rounded-full text-[20px] font-bold text-white ring-4 ${style.ring}`}
                    style={{ backgroundColor: avatarColor(user.name) }}
                  >
                    {initials(user.name)}
                  </span>
                  <span
                    className={`-mt-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style.label}`}
                  >
                    {user.rank}º
                  </span>
                  <p className="mt-2 w-full max-w-[110px] truncate text-center text-[13.5px] font-semibold">
                    {user.name}
                  </p>
                  <p className="text-[12px] text-white/70">{formatPoints(user.score)} pts</p>
                  {user.salesCount > 0 && (
                    <div className="mt-1.5">
                      <SalesBadge count={user.salesCount} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Cómo se ganan puntos">
          {HOW_TO_SCORE.map((item) => (
            <li
              key={item.label}
              className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-[12px] text-[var(--text-muted)] shadow-[var(--shadow-soft)]"
            >
              {item.label} <strong className="text-[var(--brand)]">+{item.points}</strong>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-col gap-2">
          {rest.map((user) => {
            const isMe = me?.id === user.id;
            const sold = user.salesCount > 0;
            return (
              <div
                key={user.id}
                className={`flex items-center gap-3 rounded-[18px] bg-[var(--bg-elevated)] px-4 py-3 shadow-[var(--shadow-soft)] ${
                  isMe ? 'ring-2 ring-[var(--brand)]' : sold ? 'ring-2 ring-[var(--color-gold-400)]' : ''
                }`}
              >
                <span className="w-7 shrink-0 text-center text-[14px] font-bold text-[var(--text-faint)]">
                  {user.rank}
                </span>
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white"
                  style={{ backgroundColor: avatarColor(user.name) }}
                >
                  {initials(user.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text)]">
                    <span className="truncate">{user.name}</span>
                    {isMe && (
                      <span className="rounded-full bg-[var(--violet-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand)]">
                        Tú
                      </span>
                    )}
                  </p>
                  {sold && (
                    <div className="mt-1">
                      <SalesBadge count={user.salesCount} />
                    </div>
                  )}
                </div>
                <span className="shrink-0 text-[13.5px] font-bold text-[var(--brand)]">
                  {formatPoints(user.score)} pts
                </span>
              </div>
            );
          })}
        </div>

        {ranking.length === 0 && (
          <div className="rounded-[22px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 py-16 text-center">
            <p className="font-display text-lg font-semibold text-[var(--text)]">
              Ranking vacío
            </p>
            <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
              Publica, comenta y da likes en la comunidad para sumar puntos. Cada venta como afiliado suma muchos más.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

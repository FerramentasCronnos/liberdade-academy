import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

/**
 * Manutenção pontual dos membros simulados (listar e apagar posts/comentários).
 * Protegida pelo mesmo token do ciclo: CRON_SECRET ou SIM_TICK_KEY.
 *
 * GET  ?acao=listar  → posts e comentários dos membros simulados
 * POST ?acao=apagar  → body { postIds?: string[], commentIds?: string[], removerLogs?: boolean }
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SIM = { endsWith: '@sim.liberdade.academy' };

function autorizado(request: Request) {
  // sem token configurado a rota fica fechada, inclusive no preview: ela apaga posts e comentários
  const tokens = [process.env.CRON_SECRET, process.env.SIM_TICK_KEY].filter(Boolean);
  const auth = request.headers.get('authorization');
  return tokens.length > 0 && tokens.some((t) => auth === `Bearer ${t}`);
}

export async function GET(request: Request) {
  if (!autorizado(request)) return NextResponse.json({ message: 'No autorizado.' }, { status: 401 });
  const [posts, comments, logs] = await Promise.all([
    prisma.post.findMany({
      where: { author: { email: SIM } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, createdAt: true, content: true, category: true, reviewStatus: true, space: { select: { slug: true } }, author: { select: { name: true, email: true, avatar: true } }, _count: { select: { comments: true } } },
    }),
    prisma.comment.findMany({
      where: { author: { email: SIM } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, postId: true, parentId: true, createdAt: true, content: true, reviewStatus: true, author: { select: { name: true, email: true } } },
    }),
    prisma.simMemberLog.findMany({ orderBy: { createdAt: 'asc' }, select: { eventoId: true, personaId: true, dia: true, acao: true, postId: true, comentarioId: true, estado: true, createdAt: true } }),
  ]);
  return NextResponse.json({
    posts: posts.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    comments: comments.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
    logs: logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
  });
}

export async function POST(request: Request) {
  if (!autorizado(request)) return NextResponse.json({ message: 'No autorizado.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { postIds?: string[]; commentIds?: string[]; eventoIds?: string[]; removerLogs?: boolean };
  const postIds = body.postIds ?? [];
  const commentIds = body.commentIds ?? [];
  const sim = { author: { email: SIM } };

  let comentarios = 0;
  let curtidas = 0;
  let posts = 0;
  if (commentIds.length) {
    const r = await prisma.comment.deleteMany({ where: { id: { in: commentIds }, ...sim } });
    comentarios += r.count;
  }
  if (postIds.length) {
    // apaga também os comentários (inclusive de outros) e curtidas dos posts
    const c = await prisma.comment.deleteMany({ where: { postId: { in: postIds } } });
    comentarios += c.count;
    const l = await prisma.postLike.deleteMany({ where: { postId: { in: postIds } } });
    curtidas += l.count;
    const p = await prisma.post.deleteMany({ where: { id: { in: postIds }, ...sim } });
    posts += p.count;
  }
  let logs = 0;
  if (body.removerLogs) {
    const r = await prisma.simMemberLog.deleteMany({
      where: { OR: [{ postId: { in: postIds } }, { comentarioId: { in: commentIds } }, { eventoId: { in: body.eventoIds ?? [] } }] },
    });
    logs = r.count;
  }
  return NextResponse.json({ ok: true, posts, comentarios, curtidas, logs });
}

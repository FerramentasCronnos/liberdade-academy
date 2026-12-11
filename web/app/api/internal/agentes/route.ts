import { createHash, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  addComment,
  approvePendingComment,
  approvePendingPost,
  createSpacePost,
  rejectPendingComment,
  rejectPendingPost,
  replyTicket,
  setPinned,
  setTicketStatus,
} from '@/lib/community-data';
import { SPACE_CATEGORY } from '@/lib/community';

/**
 * Porta dos agentes do OpenBot (servidor da operação) na comunidade.
 *
 * Lê o feed, as dúvidas sem resposta, a fila de moderação e os tickets, e
 * escreve como a conta "Equipo MVA" (admin, com o selo da equipe): publicar,
 * comentar, moderar, fixar e responder ticket. Fica de fora o que mexe em
 * acesso, senha, dinheiro e e-mail para todos os membros.
 *
 * A chave mora só na VPS; aqui fica o SHA-256 dela. Trocar a chave = trocar o
 * hash (ou AGENTES_KEY_SHA256 na Vercel).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const KEY_SHA256 = process.env.AGENTES_KEY_SHA256 || '8f4af72c6d87c2df7bddd930168dd87b876249fc4b72b1590ee7e6d4b62ce70a';
const TEAM_EMAIL = 'equipo@agentes.liberdade.academy';
const TEAM_NAME = 'Equipo MVA';

function authorized(header: string | null) {
  const token = header?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return false;
  const a = createHash('sha256').update(token).digest();
  const b = Buffer.from(KEY_SHA256, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

async function teamUser() {
  return prisma.user.upsert({
    where: { email: TEAM_EMAIL },
    update: { isAdmin: true },
    create: {
      email: TEAM_EMAIL,
      name: TEAM_NAME,
      // ninguém entra com esta conta: a senha é aleatória e descartada
      passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
      isAdmin: true,
      onboardingCompleted: true,
      planSource: 'bot',
    },
  });
}

const id = z.string().trim().min(1).max(80);
const texto = (max: number) => z.string().trim().min(2).max(max);
const bodySchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('espacos') }),
  z.object({
    acao: z.literal('ler'),
    espaco: z.string().trim().max(80).optional(),
    horas: z.number().int().min(1).max(24 * 30).default(48),
    limite: z.number().int().min(1).max(50).default(20),
  }),
  z.object({ acao: z.literal('post'), postId: id }),
  z.object({ acao: z.literal('sem-resposta'), horas: z.number().int().min(1).max(24 * 30).default(72) }),
  z.object({ acao: z.literal('pendentes') }),
  z.object({
    acao: z.literal('publicar'),
    espaco: z.string().trim().min(1).max(80),
    titulo: z.string().trim().max(160).optional(),
    texto: texto(4000),
    categoria: z.string().trim().max(40).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(8).optional(),
    link: z.string().trim().url().max(500).optional(),
    fixar: z.boolean().optional(),
  }),
  z.object({ acao: z.literal('comentar'), postId: id, texto: texto(2000), respostaA: id.optional() }),
  z.object({
    acao: z.literal('moderar'),
    tipo: z.enum(['post', 'comentario']),
    id,
    decisao: z.enum(['aprovar', 'recusar']),
    nota: z.string().trim().max(300).optional(),
  }),
  z.object({ acao: z.literal('fixar'), postId: id, fixado: z.boolean() }),
  z.object({ acao: z.literal('tickets'), status: z.enum(['abierto', 'en_progreso', 'resuelto', 'todos']).default('abierto') }),
  z.object({ acao: z.literal('ticket'), id }),
  z.object({ acao: z.literal('responder-ticket'), id, texto: texto(4000) }),
  z.object({ acao: z.literal('status-ticket'), id, status: z.enum(['abierto', 'en_progreso', 'resuelto']) }),
]);

const published = {
  OR: [{ reviewStatus: null }, { reviewStatus: 'approved' }],
  AND: [{ OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }] }],
};

const author = { select: { name: true, isAdmin: true } };

function cut(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

function refresh(postId?: string) {
  revalidatePath('/comunidade', 'layout');
  if (postId) revalidatePath(`/comunidade/post/${postId}`);
}

export async function POST(request: Request) {
  if (!authorized(request.headers.get('authorization'))) return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ erro: 'Dados inválidos.', detalhe: parsed.error.issues.slice(0, 3) }, { status: 422 });
  const b = parsed.data;

  try {
    switch (b.acao) {
      case 'espacos': {
        const spaces = await prisma.space.findMany({ orderBy: { order: 'asc' }, select: { slug: true, name: true, kind: true, description: true } });
        return NextResponse.json({ espacos: spaces });
      }

      case 'ler': {
        const posts = await prisma.post.findMany({
          where: {
            ...published,
            createdAt: { gte: new Date(Date.now() - b.horas * 3_600_000) },
            ...(b.espaco ? { space: { slug: b.espaco } } : {}),
          },
          orderBy: { createdAt: 'desc' },
          take: b.limite,
          include: {
            space: { select: { slug: true } },
            author,
            _count: { select: { likes: true } },
            comments: { where: { OR: [{ reviewStatus: null }, { reviewStatus: 'approved' }] }, orderBy: { createdAt: 'asc' }, take: 30, include: { author } },
          },
        });
        return NextResponse.json({
          posts: posts.map((p) => ({
            id: p.id,
            em: p.createdAt,
            espaco: p.space?.slug,
            titulo: p.title,
            texto: cut(p.content, 1200),
            autor: p.author.name,
            equipe: p.author.isAdmin,
            curtidas: p._count.likes,
            fixado: p.pinned,
            resolvido: Boolean(p.resolvedAt),
            comentarios: p.comments.map((c) => ({ id: c.id, em: c.createdAt, autor: c.author.name, equipe: c.author.isAdmin, respostaA: c.parentId, texto: cut(c.content, 600) })),
          })),
        });
      }

      case 'post': {
        const p = await prisma.post.findUnique({
          where: { id: b.postId },
          include: { space: { select: { slug: true } }, author, comments: { orderBy: { createdAt: 'asc' }, include: { author } } },
        });
        if (!p) return NextResponse.json({ erro: 'Post não encontrado.' }, { status: 404 });
        return NextResponse.json({
          id: p.id, em: p.createdAt, espaco: p.space?.slug, titulo: p.title, texto: p.content, autor: p.author.name, equipe: p.author.isAdmin, moderacao: p.reviewStatus,
          comentarios: p.comments.map((c) => ({ id: c.id, em: c.createdAt, autor: c.author.name, equipe: c.author.isAdmin, respostaA: c.parentId, moderacao: c.reviewStatus, texto: c.content })),
        });
      }

      case 'sem-resposta': {
        // posts de membros sem nenhuma resposta da equipe (pessoa, IA ou agente)
        const posts = await prisma.post.findMany({
          where: {
            ...published,
            createdAt: { gte: new Date(Date.now() - b.horas * 3_600_000) },
            author: { isAdmin: false },
            resolvedAt: null,
            comments: { none: { author: { isAdmin: true } } },
            space: { kind: { not: 'announcements' } },
          },
          orderBy: { createdAt: 'asc' },
          take: 50,
          include: { space: { select: { slug: true } }, author, _count: { select: { comments: true } } },
        });
        return NextResponse.json({
          posts: posts.map((p) => ({ id: p.id, em: p.createdAt, espaco: p.space?.slug, titulo: p.title, texto: cut(p.content, 800), autor: p.author.name, comentarios: p._count.comments })),
        });
      }

      case 'pendentes': {
        const [posts, comments] = await Promise.all([
          prisma.post.findMany({ where: { reviewStatus: 'pending' }, orderBy: { createdAt: 'asc' }, include: { author, space: { select: { slug: true } } } }),
          prisma.comment.findMany({ where: { reviewStatus: 'pending' }, orderBy: { createdAt: 'asc' }, include: { author, post: { select: { id: true, title: true } } } }),
        ]);
        return NextResponse.json({
          posts: posts.map((p) => ({ id: p.id, em: p.createdAt, espaco: p.space?.slug, autor: p.author.name, motivo: p.reviewNote, titulo: p.title, texto: cut(p.content, 800) })),
          comentarios: comments.map((c) => ({ id: c.id, em: c.createdAt, postId: c.post.id, post: c.post.title, autor: c.author.name, motivo: c.reviewNote, texto: cut(c.content, 600) })),
        });
      }

      case 'publicar': {
        const team = await teamUser();
        const { post } = await createSpacePost({
          userId: team.id,
          spaceSlug: b.espaco,
          title: b.titulo,
          content: b.texto,
          category: b.categoria || SPACE_CATEGORY[b.espaco] || 'dica',
          tags: b.tags,
          link: b.link,
          pinned: b.fixar,
          notifyEmail: false, // e-mail para todos os membros fica com a equipe humana
        });
        refresh(post.id);
        return NextResponse.json({ ok: true, postId: post.id });
      }

      case 'comentar': {
        const team = await teamUser();
        const c = await addComment({ userId: team.id, postId: b.postId, content: b.texto, parentId: b.respostaA });
        refresh(b.postId);
        return NextResponse.json({ ok: true, comentarioId: c.id });
      }

      case 'moderar': {
        if (b.tipo === 'post') {
          if (b.decisao === 'aprovar') await approvePendingPost(b.id);
          else await rejectPendingPost(b.id, b.nota);
          refresh(b.id);
        } else {
          if (b.decisao === 'aprovar') await approvePendingComment(b.id);
          else await rejectPendingComment(b.id, b.nota);
          refresh();
        }
        revalidatePath('/admin');
        return NextResponse.json({ ok: true });
      }

      case 'fixar': {
        await setPinned(b.postId, b.fixado);
        refresh(b.postId);
        return NextResponse.json({ ok: true });
      }

      case 'tickets': {
        const tickets = await prisma.ticket.findMany({
          where: b.status === 'todos' ? {} : { status: b.status },
          orderBy: { lastMessageAt: 'desc' },
          take: 50,
          include: { user: { select: { name: true } }, messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { fromSupport: true, content: true, createdAt: true } } },
        });
        return NextResponse.json({
          tickets: tickets.map((t) => ({
            id: t.id, assunto: t.subject, categoria: t.category, status: t.status, membro: t.user.name, ultima: t.lastMessageAt,
            ultimaDaEquipe: t.messages[0]?.fromSupport ?? false, trecho: cut(t.messages[0]?.content ?? '', 300),
          })),
        });
      }

      case 'ticket': {
        const t = await prisma.ticket.findUnique({
          where: { id: b.id },
          include: { user: { select: { name: true } }, messages: { orderBy: { createdAt: 'asc' }, include: { author: { select: { name: true } } } } },
        });
        if (!t) return NextResponse.json({ erro: 'Ticket não encontrado.' }, { status: 404 });
        return NextResponse.json({
          id: t.id, assunto: t.subject, categoria: t.category, status: t.status, membro: t.user.name,
          mensagens: t.messages.map((m) => ({ em: m.createdAt, daEquipe: m.fromSupport, autor: m.author.name, texto: m.content, anexos: m.attachments.length })),
        });
      }

      case 'responder-ticket': {
        const team = await teamUser();
        await replyTicket(b.id, team.id, b.texto);
        revalidatePath(`/comunidade/soporte/${b.id}`);
        revalidatePath('/comunidade/soporte');
        return NextResponse.json({ ok: true });
      }

      case 'status-ticket': {
        await setTicketStatus(b.id, b.status);
        revalidatePath(`/comunidade/soporte/${b.id}`);
        revalidatePath('/comunidade/soporte');
        return NextResponse.json({ ok: true });
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[agentes]', b.acao, msg);
    return NextResponse.json({ erro: msg.slice(0, 300) }, { status: 400 });
  }
}

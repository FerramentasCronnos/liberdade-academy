/**
 * Motor dos membros simulados: executa os eventos vencidos do plano de 14
 * dias, gera cada mensagem com o Grok (vía OpenRouter, como o resto das IAs
 * do produto) e publica na comunidade como um membro comum — passando pela
 * mesma moderação que qualquer membro passa.
 *
 * Modos:
 *  - ciclo normal (cron): publica o que venceu, respeitando o cupo por rodada;
 *  - ?prueba=1: genera y devuelve los mensajes SIN publicar (para probar en
 *    el preview de Vercel sin tocar la comunidad real);
 *  - ?informe=1: métricas del día para el reporte diario de curadoria.
 */

import bcrypt from 'bcryptjs';
import { waitUntil } from '@vercel/functions';
import { prisma } from '@/lib/db';
import { retrieve } from '@/lib/assistant';
import { addComment, createSpacePost } from '@/lib/community-data';
import { screenForReview } from '@/lib/moderation';
import { SPACE_CATEGORY } from '@/lib/community';
import { emailDaPersona, esPersonaSimulada, personaPorId, PERSONAS, type Persona } from './personas';
import { eventosVencidos, plano, personaDoEvento, tarefasDoDia, type SimEvento } from './plano';

const MODELO = process.env.SIM_MEMBERS_MODEL || 'x-ai/grok-4.7';
/** Palavras por estilo de persona: ninguém escreve igual. */
const PALABRAS: Record<Persona['estilo'], number> = { breve: 45, medio: 90, detallado: 160 };
/** Limite por rodada do cron: o feed cresce aos poucos, nunca em bloco. */
const LIMITE_POR_CICLO = 1;
/** Intervalo mínimo entre ciclos reais (qualquer gatilho): nada de rajada. */
const INTERVALO_CICLO_MS = 12 * 60_000;

export function ativado() {
  return process.env.SIM_MEMBERS_ENABLED === '1' && Boolean(process.env.OPENROUTER_API_KEY);
}

/** Día 1–14 del plan según SIM_MEMBERS_START; null si no arrancó. */
export function diaAtual(): number | null {
  const inicio = process.env.SIM_MEMBERS_START;
  if (!inicio) return null;
  const t = new Date(inicio).getTime();
  if (Number.isNaN(t)) return null;
  const dia = Math.floor((Date.now() - t) / 86_400_000) + 1;
  return dia >= 1 && dia <= 14 ? dia : dia > 14 ? 15 : null;
}

/* ------------------------------------------------------------------- Grok */

async function grok(messages: Array<{ role: 'system' | 'user'; content: string }>) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY não configurada.');
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'Máquina de Ventas Automáticas' },
    body: JSON.stringify({ model: MODELO, messages, max_tokens: 500, temperature: 0.95 }),
  });
  if (!response.ok) throw new Error(`OpenRouter ${response.status}`);
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() ?? '';
}

/* --------------------------------------------------------------- personas */

const DOMINIOS_NAO_MEMBRO = ['@bot.liberdade.academy', '@sim.liberdade.academy', '@agentes.liberdade.academy'];

export function emailDeMembroReal(email: string) {
  return !DOMINIOS_NAO_MEMBRO.some((d) => email.endsWith(d));
}

async function usuarioDaPersona(p: Persona) {
  return prisma.user.upsert({
    where: { email: emailDaPersona(p) },
    update: { name: p.nombre, bio: p.bio, avatar: p.avatar, niche: p.nicho ?? null },
    create: {
      email: emailDaPersona(p),
      name: p.nombre,
      // ninguém entra com essas contas: senha aleatória e descartada
      passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
      bio: p.bio,
      avatar: p.avatar,
      niche: p.nicho ?? null,
      onboardingCompleted: true,
      alreadySelling: p.tipo === 'veterano' ? true : false,
      planSource: 'sim',
    },
  });
}

/** Mantém os perfis já criados com o avatar/bio atuais da configuração (ex.: foto nova). */
async function sincronizarPerfis() {
  const usuarios = await prisma.user.findMany({ where: { email: { endsWith: '@sim.liberdade.academy' } }, select: { id: true, email: true, avatar: true, bio: true, name: true } });
  const porEmail = new Map(PERSONAS.map((p) => [emailDaPersona(p), p]));
  for (const u of usuarios) {
    const p = porEmail.get(u.email);
    if (!p) continue;
    if (u.avatar === p.avatar && u.bio === p.bio && u.name === p.nombre) continue;
    await prisma.user.update({ where: { id: u.id }, data: { avatar: p.avatar, bio: p.bio, name: p.nombre } }).catch(() => {});
  }
}

/* ----------------------------------------------------------------- prompts */

function promptPersona(p: Persona, tarea: string, contexto: string, fragmento?: string) {
  return `Eres ${p.nombre}, miembro común de una comunidad privada de un curso online de ventas y afiliados (Máquina de Ventas Automáticas, "MVA"). Escribes UN mensaje en esa comunidad.

Tu perfil: ${p.bio}${p.nicho ? `. Tu nicho: ${p.nicho}.` : ''}
Tu tarea en este mensaje: ${tarea}

${contexto}
${fragmento ? `\nMaterial real de las clases del curso (úsalo de base, pero no lo cites textual ni menciones "fragmento"; puedes mencionar la clase por su nombre si ayuda):\n${fragmento.slice(0, 1500)}\n` : ''}
Reglas:
- Español coloquial neutro, como en un grupo de WhatsApp de gente que está aprendiendo a vender. Nada de "estimado colega" ni saludos formales.
- Máximo unas ${PALABRAS[p.estilo]} palabras. Si tu estilo es breve, una o dos frases bastan; no rellenes.
- Eres un miembro más: jamás hables como equipo, soporte ni "equipo MVA".
- Cifras propias modestas y creíbles (comisiones de US$ 5 a US$ 40); no prometas resultados a nadie ni des consejos de garantía.
- Si celebras o cuentas un resultado, di qué aplicaste del curso, sin fórmula mágica.
- Sin listas, sin títulos, sin markdown. Texto plano. Emoji solo si es muy tuyo.
- Responde SOLO con el texto del mensaje, sin comillas.`;
}

/** Contexto do alvo do comentário: o post (e a conversa até agora). */
async function contextoComentario(postId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      author: { select: { name: true } },
      comments: { where: { OR: [{ reviewStatus: null }, { reviewStatus: 'approved' }] }, orderBy: { createdAt: 'asc' }, take: 12, include: { author: { select: { name: true } } } },
    },
  });
  if (!post) return null;
  const conversa = post.comments.map((c) => `${c.author.name}: ${c.content.slice(0, 240)}`).join('\n');
  return `Conversa a la que entras (publicación de ${post.author.name}):\n${(post.title ? `${post.title}\n` : '') + post.content.slice(0, 800)}\n${conversa ? `\nComentarios hasta ahora:\n${conversa}` : '\n(Sodavía sin comentarios: el tuyo es el primero.)'}`;
}

/* ------------------------------------------------------------- ejecución */

export interface ResultadoEvento {
  eventoId: string;
  personaId: string;
  acao: SimEvento['acao'];
  estado: 'publicado' | 'omitido' | 'error';
  postId?: string;
  comentarioId?: string;
  texto?: string;
  error?: string;
}

/** Genera el mensaje de un evento. Sin efectos: la publicacion la decide quien llama. */
async function generarEvento(e: SimEvento, contextoPrueba?: string): Promise<string> {
  const p = personaDoEvento(e);
  if (!p) throw new Error(`Persona ${e.personaId} no encontrada`);

  let contexto = '';
  let fragmento: string | undefined;
  if (e.acao === 'comentario' && e.dependeDe) {
    if (contextoPrueba) {
      // modo prueba: o post alvo foi gerado nesta mesma rodada e não existe no banco
      contexto = contextoPrueba;
    } else {
      const alvo = await logDoEvento(e.dependeDe);
      if (!alvo?.postId) throw new Error(alvo?.estado === 'omitido' ? 'Paso anterior omitido' : 'Paso anterior sin post');
      const c = await contextoComentario(alvo.postId);
      if (!c) throw new Error('Post del arco no encontrado');
      contexto = c;
    }
  }
  if (e.fragmento) {
    // gira o tema entre as aulas reais: sem isso, todos os eventos pedem a mesma classe
    const TEMAS = ['dominio y Bluehost', 'pagina de producto', 'oferta y precio', 'trafico y anuncios', 'videos y ganchos', 'catalogo y comisiones'];
    const tema = TEMAS[(e.instancia + e.paso) % TEMAS.length];
    const hits = await retrieve('general', tema, 2);
    fragmento = hits.map((h) => `(${h.title})\n${h.content}`).join('\n\n') || undefined;
  }
  const texto = await grok([
    { role: 'system', content: promptPersona(p, e.guia, contexto, fragmento) },
    { role: 'user', content: e.acao === 'post' ? 'Escribe tu publicación.' : 'Escribe tu comentario.' },
  ]);
  if (!texto) throw new Error('Respuesta vacía del modelo');
  return texto.replace(/^["“']|["”']$/g, '').trim();
}

async function logDoEvento(eventoId: string) {
  return prisma.simMemberLog.findUnique({ where: { eventoId } });
}

async function executados() {
  const rows = await prisma.simMemberLog.findMany({ select: { eventoId: true } });
  return new Set(rows.map((r) => r.eventoId));
}

/**
 * Comentários marcados como omitidos porque o post do arco falhou (ex.: erro
 * do modelo): o post ainda vai ser gerado, então o comentário volta ao plano.
 */
async function limparOmitidosOrfaos() {
  // olha TODOS os logs: o post do arco pode estar 'ok' (não só 'omitido')
  const logs = await prisma.simMemberLog.findMany({ where: { eventoId: { not: 'ciclo-ultima' } }, select: { id: true, eventoId: true, estado: true } });
  const ids = new Set(logs.map((l) => l.eventoId));
  const orfaos = logs.filter((l) => {
    if (l.estado !== 'omitido') return false;
    const m = l.eventoId.match(/^(.*)#p(\d+)$/);
    if (!m || m[2] === '0') return false;
    return !ids.has(`${m[1]}#p0`);
  });
  if (orfaos.length) await prisma.simMemberLog.deleteMany({ where: { id: { in: orfaos.map((o) => o.id) } } });
  return orfaos.length;
}

/** Un ciclo del cron: eventos vencidos + tareas dinámicas del día. */
export async function ejecutarCiclo(opciones: { prueba?: boolean; diaForzado?: number; forcar?: boolean } = {}): Promise<ResultadoEvento[]> {
  const dia = opciones.diaForzado ?? diaAtual();
  if (!dia) throw new Error('SIM_MEMBERS_START no configura un día válido (1–14).');
  const hora = new Date().getUTCHours();
  if (!opciones.prueba && !opciones.forcar) {
    // freio global: um único evento a cada 12 min, venha o gatilho de onde vier
    const ultimo = await prisma.simMemberLog.findUnique({ where: { eventoId: 'ciclo-ultima' } });
    if (ultimo && Date.now() - ultimo.createdAt.getTime() < INTERVALO_CICLO_MS) return [];
    await prisma.simMemberLog.upsert({
      where: { eventoId: 'ciclo-ultima' },
      update: { createdAt: new Date() },
      create: { eventoId: 'ciclo-ultima', personaId: '-', dia, acao: 'ciclo', estado: 'ok' },
    }).catch(() => {});
  }
  if (!opciones.prueba) {
    await prisma.simMemberLog.deleteMany({ where: { estado: 'procesando', createdAt: { lt: new Date(Date.now() - 15 * 60_000) } } }).catch(() => ({ count: 0 }));
    await limparOmitidosOrfaos().catch(() => 0);
    await sincronizarPerfis().catch(() => undefined);
  }
  const ya = await executados();
  const vencidos = eventosVencidos(dia, hora, ya).slice(0, 12); // pula opcionais até publicar 1
  const resultados: ResultadoEvento[] = [];
  // modo prueba: textos dos posts gerados nesta rodada, para os comentários
  const postsPrueba = new Map<string, { personaId: string; texto: string }>();

  for (const e of vencidos) {
    if (!opciones.prueba) {
      // reserva o evento antes de gerar/publicar: dois gatilhos ao mesmo tempo
      // nunca postam o mesmo evento duas vezes (unique em eventoId)
      try {
        await prisma.simMemberLog.create({ data: { eventoId: e.id, personaId: e.personaId, dia: e.dia, acao: e.acao, estado: 'procesando' } });
      } catch (err) {
        if ((err as { code?: string })?.code === 'P2002') continue; // outro ciclo pegou
        throw err;
      }
      if (e.opcional) {
        await prisma.simMemberLog.update({ where: { eventoId: e.id }, data: { estado: 'omitido' } }).catch(() => {});
        continue;
      }
    }
    const r: ResultadoEvento = { eventoId: e.id, personaId: e.personaId, acao: e.acao, estado: 'publicado' };
    try {
      const alvoPrueba = e.dependeDe ? postsPrueba.get(e.dependeDe) : undefined;
      const contextoPrueba = alvoPrueba
        ? `Conversa a la que entras (publicación de ${personaPorId(alvoPrueba.personaId)?.nombre ?? 'un miembro'}):\n${alvoPrueba.texto}\n(Sodavía sin comentarios: el tuyo es el primero.)`
        : undefined;
      const texto = await generarEvento(e, contextoPrueba);
      r.texto = texto;
      if (e.acao === 'post') postsPrueba.set(e.id, { personaId: e.personaId, texto });
      if (!opciones.prueba) {
        const p = personaDoEvento(e)!;
        const user = await usuarioDaPersona(p);
        const revision = await screenForReview(texto);
        if (e.acao === 'post') {
          const { post } = await createSpacePost({
            userId: user.id,
            spaceSlug: e.espacio!,
            content: texto,
            category: e.categoria || SPACE_CATEGORY[e.espacio!] || 'dica',
            review: revision.flagged ? { term: revision.term } : undefined,
          });
          r.postId = post.id;
          await prisma.simMemberLog.update({ where: { eventoId: e.id }, data: { postId: post.id, estado: revision.flagged ? 'en-revision' : 'ok' } });
        } else {
          const alvo = e.dependeDe ? await logDoEvento(e.dependeDe) : null;
          if (!alvo?.postId) throw new Error('Paso anterior sin post');
          const comment = await addComment({ userId: user.id, postId: alvo.postId, content: texto, review: revision.flagged ? { term: revision.term } : undefined });
          r.comentarioId = comment.id;
          r.postId = alvo.postId;
          await prisma.simMemberLog.update({ where: { eventoId: e.id }, data: { postId: alvo.postId, comentarioId: comment.id, estado: 'ok' } });
        }
      }
    } catch (error) {
      r.estado = 'error';
      r.error = error instanceof Error ? error.message : String(error);
      if (!opciones.prueba) {
        if (r.error === 'Paso anterior omitido' || r.error.includes('Solo el equipo responde')) {
          await prisma.simMemberLog.update({ where: { eventoId: e.id }, data: { estado: 'omitido' } }).catch(() => {});
          r.estado = 'omitido';
        } else {
          // falhou de verdade (rede, modelo...): solta a reserva para tentar de novo
          await prisma.simMemberLog.delete({ where: { eventoId: e.id } }).catch(() => {});
        }
      }
      console.error('[sim-members]', e.id, r.error);
    }
    resultados.push(r);
    if (!opciones.prueba && resultados.length >= LIMITE_POR_CICLO) break;
  }

  if (!opciones.prueba && resultados.length === 0) await tareasDinamicas(dia, hora);
  return resultados;
}

/* ------------------------------------------------- tareas con miembros reales */

/** Posts de miembros reales, publicados y sin ninguna respuesta. */
async function postsRealesSinRespuesta() {
  return prisma.post.findMany({
    where: {
      createdAt: { gte: new Date(Date.now() - 72 * 3_600_000) },
      resolvedAt: null,
      reviewStatus: null,
      space: { kind: 'posts' },
      author: {
        isAdmin: false,
        AND: [
          { email: { not: { endsWith: '@bot.liberdade.academy' } } },
          { email: { not: { endsWith: '@sim.liberdade.academy' } } },
          { email: { not: { endsWith: '@agentes.liberdade.academy' } } },
        ],
      },
      comments: { none: {} },
    },
    orderBy: { createdAt: 'asc' },
    take: 10,
    include: { author: { select: { name: true } } },
  });
}

async function tareasDinamicas(dia: number, hora: number) {
  for (const tarea of tarefasDoDia(dia)) {
    if (tarea.tipo === 'respuesta-real') {
      const hechos = await prisma.simMemberLog.count({ where: { eventoId: { startsWith: `din:respuesta-real:${dia}:` }, estado: 'ok' } });
      if (tarea.cupo - hechos <= 0) continue;
      const post = (await postsRealesSinRespuesta())[0];
      if (!post) continue;
      try {
        const helper = personaHelper(hora, post.author.name);
        if (!helper) continue;
        const texto = await grok([
          {
            role: 'system',
            content: promptPersona(
              helper,
              'ayudas al compañero con su duda, desde tu experiencia y lo que aprendiste en las clases. Si no sabes la respuesta exacta, aporta lo que te funcionó a ti en algo parecido.',
              `Publicación de ${post.author.name}:\n${(post.title ? `${post.title}\n` : '') + post.content.slice(0, 800)}`,
              (await retrieve('general', post.content, 2)).map((h) => `(${h.title})\n${h.content}`).join('\n\n') || undefined,
            ),
          },
          { role: 'user', content: 'Escribe tu comentario.' },
        ]);
        if (!texto) continue;
        const user = await usuarioDaPersona(helper);
        const revision = await screenForReview(texto);
        const c = await addComment({ userId: user.id, postId: post.id, content: texto, review: revision.flagged ? { term: revision.term } : undefined });
        await prisma.simMemberLog.create({ data: { eventoId: `din:respuesta-real:${dia}:${post.id}`, personaId: helper.id, dia, acao: 'comentario', postId: post.id, comentarioId: c.id, estado: 'ok' } });
        return; // uma ação por ciclo
      } catch (error) {
        console.error('[sim-members] respuesta-real', post.id, error);
        continue;
      }
    }

    if (tarea.tipo === 'like-real') {
      const hechos = await prisma.simMemberLog.count({ where: { eventoId: { startsWith: `din:like-real:${dia}:` }, estado: 'ok' } });
      if (tarea.cupo - hechos <= 0) continue;
      const posts = await prisma.post.findMany({
        where: { createdAt: { gte: new Date(Date.now() - 48 * 3_600_000) }, reviewStatus: null, space: { kind: { in: ['posts', 'intro'] } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      for (const post of posts.slice(0, 10)) {
        const helper = personaHelper(hora);
        if (!helper) break;
        try {
          const user = await usuarioDaPersona(helper);
          await prisma.postLike.create({ data: { postId: post.id, userId: user.id } });
          await prisma.simMemberLog.create({ data: { eventoId: `din:like-real:${dia}:${post.id}`, personaId: helper.id, dia, acao: 'like', postId: post.id, estado: 'ok' } });
          return; // uma ação por ciclo
        } catch {
          // like duplicado: tenta o próximo
        }
      }
    }
  }
}

/** Helper de la hora actual: gente cuya ventana está abierta ahora (UTC). */
function personaHelper(hora: number, excluirNombre?: string) {
  const candida = PERSONAS.filter(
    (p) => (p.tipo === 'veterano' || p.tipo === 'activo' || p.tipo === 'empolgado') && p.nombre !== excluirNombre && p.horas.some(([a, b]) => hora >= a && hora < b),
  );
  if (!candida.length) return null;
  // estable dentro del minuto: dos llamadas en el mismo ciclo eligen igual
  return candida[Math.floor((Date.now() / 60_000) % candida.length)];
}

/* ------------------------------------------------------------------ informe */

export async function informe() {
  const dia = diaAtual();
  const desde = new Date(Date.now() - 86_400_000);
  const [postsSim, comentariosSim, likesSim, respuestasAReales, enRevision] = await Promise.all([
    prisma.simMemberLog.count({ where: { acao: 'post', estado: { not: 'omitido' }, createdAt: { gte: desde } } }),
    prisma.simMemberLog.count({ where: { acao: 'comentario', estado: { not: 'omitido' }, createdAt: { gte: desde } } }),
    prisma.simMemberLog.count({ where: { acao: 'like', estado: 'ok', createdAt: { gte: desde } } }),
    prisma.simMemberLog.count({ where: { eventoId: { startsWith: 'din:respuesta-real:' }, estado: 'ok', createdAt: { gte: desde } } }),
    prisma.simMemberLog.count({ where: { estado: 'en-revision' } }),
  ]);

  // membros reais que puxaram assunto nas últimas 24h (post ou comentário em conteúdo sim)
  const logs = await prisma.simMemberLog.findMany({ where: { postId: { not: null } }, select: { postId: true } });
  const postIdsSim = [...new Set(logs.map((l) => l.postId).filter((x): x is string => Boolean(x)))];
  const humanos = await prisma.comment.count({
    where: { post: { id: { in: postIdsSim } }, createdAt: { gte: desde }, author: { email: { not: { endsWith: '@sim.liberdade.academy' } } } },
  });

  const postsHumanos = await prisma.post.count({
    where: { createdAt: { gte: desde }, author: { isAdmin: false, email: { not: { endsWith: '@sim.liberdade.academy' } } } },
  });

  return {
    dia,
    modelo: MODELO,
    ultimas24h: { postsSim, comentariosSim, likesSim, respuestasAReales, postsHumanos, comentariosHumanosEnSim: humanos, enRevision },
    totalEventosPlano: plano().eventos.length,
  };
}

/**
 * Ciclo disparado por visita à comunidade (padrão do projeto: sem cron
 * frequente no plano atual). Freio de 10 minutos para não gerar mensagem a
 * cada carregamento de página; roda depois da resposta HTTP.
 */
export async function agendarCicloPorVisita() {
  if (!ativado()) return;
  if (!diaAtual()) return; // fora da janela de 14 dias: nada a fazer
  // o freio de 12 min fica dentro de ejecutarCiclo (vale para todos os gatilhos)
  waitUntil(
    ejecutarCiclo()
      .then((r) => { if (r.length) console.log('[sim-members] ciclo por visita:', r.length, 'eventos'); })
      .catch((e) => console.error('[sim-members] ciclo por visita', e)),
  );
}

export { esPersonaSimulada };

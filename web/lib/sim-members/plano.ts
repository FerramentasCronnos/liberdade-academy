/**
 * Plano de 14 dias em 3 ondas para os membros simulados.
 *
 * O plano é determinístico (PRNG com semente fixa): qualquer execução, em
 * qualquer região da Vercel, monta exatamente o mesmo calendário. O que foi
 * executado fica no banco (SimMemberLog); o plano em si nunca muda.
 *
 * Ondas:
 *  1 (días 1–4)  presentación y primeros movimientos;
 *  2 (días 5–9)  dudas, desanimados, nichos, curiosos;
 *  3 (días 10–14) resultados, defensores, cierres de arco.
 *
 * Distribuição NÃO uniforme por diseño: cada arco tem su día, y cada persona
 * su ventana de horario. Tareas dinámicas (responder y dar likes a miembros
 * reales) tienen cupo por día, pero el destino lo decide el motor con el
 * estado real de la comunidad.
 */

import { ARCOS } from './arcos';
import { PERSONAS, personaPorId, type Persona, type TipoPersona } from './personas';

export interface SimEvento {
  id: string;
  arco: string;
  instancia: number;
  paso: number;
  /** 1–14 */
  dia: number;
  /** 0–23, dentro de una ventana de la persona */
  hora: number;
  personaId: string;
  acao: 'post' | 'comentario';
  /** evento do mesmo arco cujo post este comentário continua */
  dependeDe?: string;
  espacio?: string;
  categoria?: string;
  guia: string;
  fragmento?: boolean;
  /** True = o motor pode pular (conversas nem sempre terminam resolvidas). */
  opcional?: boolean;
}

/** Tarea diaria que no tiene persona fija: el motor elige según la comunidad real. */
export interface TareaDinamica {
  dia: number;
  tipo: 'respuesta-real' | 'like-real';
  cupo: number;
}

/* ------------------------------------------------------------------- PRNG */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** PRNG por instancia: mudar uma atribuição não embaralha o plano inteiro. */
function prng(nome: string) {
  let h = 2166136261;
  for (let i = 0; i < nome.length; i++) {
    h ^= nome.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return mulberry32(h);
}

const entre = (r: () => number, min: number, max: number) => min + Math.floor(r() * (max - min + 1));

function elegir<T>(r: () => number, lista: T[]): T {
  return lista[Math.floor(r() * lista.length)];
}

/* ------------------------------------------------------------- utilidades */

function porTipo(tipo: TipoPersona) {
  return PERSONAS.filter((p) => p.tipo === tipo);
}

/** Horas concretas de las ventanas de la persona. */
function horasDaJanela(p: Persona) {
  const horas: number[] = [];
  for (const [a, b] of p.horas) for (let h = a; h < b && h < 24; h++) horas.push(h);
  return horas;
}

/**
 * Elige, dentro de las ventanas de la persona, la hora menos ocupada del día
 * (y con desempate aleatorio estable): el movimiento se reparte por las 24h
 * en vez de concentrarse en la noche.
 */
function escolherHora(r: () => number, p: Persona, dia: number, ocupacao: Map<string, number>, minHora = 0) {
  const todas = horasDaJanela(p);
  const cand = todas.filter((h) => h >= minHora);
  const lista = cand.length ? cand : todas;
  if (!lista.length) return 8;
  const pontuadas = lista.map((h) => ({ h, n: ocupacao.get(`${dia}:${h}`) ?? 0, t: r() }));
  pontuadas.sort((a, b) => a.n - b.n || a.t - b.t);
  return pontuadas[0].h;
}

/** Persona de un tipo willing para el papel; con más días activos pesa más. */
function sortearPersona(r: () => number, tipos: TipoPersona[], excluir: Set<string>): Persona | null {
  const pool: Persona[] = [];
  for (const t of tipos) for (const p of porTipo(t)) if (!excluir.has(p.id)) pool.push(...Array(Math.max(1, Math.round(p.dias.length / 2))).fill(p));
  if (!pool.length) return null;
  return elegir(r, pool);
}

const arcoPorId = (id: string) => ARCOS.find((a) => a.id === id)!;

/** Instancia un arco a partir del día de inicio. */
function instanciar(
  arcoId: string,
  instancia: number,
  diaInicio: number,
  actor: Persona,
  ayudantes: Persona[],
  opcionalPorPaso: (i: number) => boolean,
  ocupacao: Map<string, number>,
): SimEvento[] {
  const arco = arcoPorId(arcoId);
  const r = prng(`${arcoId}#${instancia}`);
  const eventos: SimEvento[] = [];
  const quem = (papel: string) => (papel === 'actor' ? actor : ayudantes[Number(papel.slice('ayudante'.length)) - 1] ?? actor);
  let postId: string | null = null;
  let horaAnterior = -1;

  arco.pasos.forEach((paso, i) => {
    const persona = quem(paso.papel);
    const dia = diaInicio + paso.dia;
    // same-day passes happen after the previous step (conversation order)
    const minHora = paso.dia === 0 ? Math.max(0, horaAnterior) : 0;
    let hora = escolherHora(r, persona, dia, ocupacao, minHora);
    if (paso.dia === 0 && hora < horaAnterior) hora = Math.min(23, horaAnterior + 1);
    horaAnterior = hora;
    ocupacao.set(`${dia}:${hora}`, (ocupacao.get(`${dia}:${hora}`) ?? 0) + 1);

    const id = `${arcoId}#${instancia}#p${i}`;
    if (paso.acao === 'post') postId = id;

    eventos.push({
      id,
      arco: arcoId,
      instancia,
      paso: i,
      dia,
      hora,
      personaId: persona.id,
      acao: paso.acao,
      dependeDe: paso.acao === 'comentario' ? postId ?? undefined : undefined,
      espacio: paso.espacio,
      categoria: paso.categoria,
      guia: paso.guia,
      fragmento: paso.fragmento,
      opcional: opcionalPorPaso(i),
    });
  });
  return eventos;
}

/* ------------------------------------------------------------------ plano */

function construirPlano(): { eventos: SimEvento[]; dinamicas: TareaDinamica[] } {
  const instanciasGerais: SimEvento[][] = [];
  const dinamicas: TareaDinamica[] = [];
  const ocupacao = new Map<string, number>();

  // Chance de pular un paso: el último más que los otros (conversas que no
  // cierran perfecto). Estable por id del evento.
  const opcional = (arcoId: string, instancia: number, paso: number, total: number) => {
    const r = prng(`opcional#${arcoId}#${instancia}#${paso}`);
    return paso === total - 1 ? r() < 0.15 : r() < 0.05;
  };

  /* ----- Onda 1 (días 1–4): presentaciones de ~la mitad, primeros curiosos y cépticos */

  const presentaveis = PERSONAS.filter((p) => p.tipo !== 'veterano' || true);
  const rPres = prng('presentaciones');
  const ordemPres = [...presentaveis].sort((a, b) => {
    // hiperactivos y veteranos primero, después aleatorio estable
    const peso = (p: Persona) => (p.tipo === 'activo' ? 0 : p.tipo === 'veterano' ? 1 : 2) + rPres();
    return peso(a) - peso(b);
  });
  const quantosPres = 34;
  const presPorDia = [4, 4, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2];
  let idxPres = 0;
  const apresentados = new Set<string>();
  presPorDia.forEach((quantos, di) => {
    for (let k = 0; k < quantos && idxPres < quantosPres; k++, idxPres++) {
      const actor = ordemPres[idxPres];
      apresentados.add(actor.id);
      const ayudante = sortearPersona(rPres, ['activo', 'empolgado', 'veterano'], new Set([actor.id]));
      if (!ayudante) continue;
      instanciasGerais.push(instanciar('presentacion', idxPres, di + 1, actor, [ayudante], (_i) => false, ocupacao));
    }
  });

  /* ----- Curiosos (días 2–7) */

  const rCur = prng('curiosos');
  porTipo('curioso').forEach((actor, i) => {
    const a1 = sortearPersona(rCur, ['veterano', 'empolgado'], new Set([actor.id]));
    if (!a1) return;
    const a2 = sortearPersona(rCur, ['duvida', 'activo'], new Set([actor.id, a1.id]));
    if (!a2) return;
    const diaInicio = 1 + (i % 6);
    instanciasGerais.push(instanciar('curioso', i, diaInicio, actor, [a1, a2], (p) => opcional('curioso', i, p, 4), ocupacao));
  });

  /* ----- Cépticos (días 2–5; el paso defensor cae en la onda 3) */

  porTipo('cetico').forEach((actor, i) => {
    const rCet = prng(`cetico-ayudante#${i}`);
    const a1 = sortearPersona(rCet, ['veterano', 'empolgado'], new Set([actor.id]));
    if (!a1) return;
    instanciasGerais.push(instanciar('cetico-defensor', i, 2 + i, actor, [a1], (p) => opcional('cetico-defensor', i, p, 4), ocupacao));
  });

  /* ----- Onda 2: dudas con ayuda (días 3–9), desanimados (4–9), nichos (5–8) */

  const rDuv = prng('duvidas');
  const actoresDuv = [...porTipo('duvida')].sort(() => rDuv() - 0.5).slice(0, 12);
  actoresDuv.forEach((actor, i) => {
    const a1 = sortearPersona(rDuv, ['veterano', 'activo'], new Set([actor.id]));
    if (!a1) return;
    instanciasGerais.push(instanciar('duvida-ayuda', i, 1 + (i % 9), actor, [a1], (p) => opcional('duvida-ayuda', i, p, 4), ocupacao));
  });

  porTipo('travado').forEach((actor, i) => {
    const rDes = prng(`desanimado-ayudantes#${i}`);
    const a1 = sortearPersona(rDes, ['empolgado', 'activo', 'veterano'], new Set([actor.id]));
    if (!a1) return;
    const a2 = sortearPersona(rDes, ['veterano', 'empolgado'], new Set([actor.id, a1.id]));
    if (!a2) return;
    instanciasGerais.push(instanciar('desanimado', i, 2 + (i % 6), actor, [a1, a2], (p) => opcional('desanimado', i, p, 5), ocupacao));
  });

  porTipo('nicho').forEach((actor, i) => {
    const rNic = prng(`nicho-ayudante#${i}`);
    const a1 = sortearPersona(rNic, ['veterano', 'activo', 'empolgado'], new Set([actor.id]));
    if (!a1) return;
    instanciasGerais.push(instanciar('nicho', i, 2 + (i % 4), actor, [a1], (p) => opcional('nicho', i, p, 3), ocupacao));
  });

  /* ----- Onda 3 (días 10–13): resultados — empolgados que conseguiram,
     dos que estaban trancados y vuelven con venta, y un veterano */

  const rRes = prng('resultados');
  const actoresRes: Persona[] = [
    ...[...porTipo('empolgado')].sort(() => rRes() - 0.5).slice(0, 6),
    ...porTipo('travado').slice(0, 2),
    ...porTipo('duvida').slice(0, 2),
  ].slice(0, 10);
  actoresRes.forEach((actor, i) => {
    const a1 = sortearPersona(rRes, ['activo', 'empolgado'], new Set([actor.id]));
    if (!a1) return;
    const a2 = sortearPersona(rRes, ['empolgado', 'veterano', 'nicho', 'duvida'], new Set([actor.id, a1.id]));
    if (!a2) return;
    // primeiras pequenas vitórias já na onda 2 (días 5–7); o grosso fecha na onda 3
    const diaInicio = i < 3 ? 1 + i : 10 + ((i - 3) % 4);
    instanciasGerais.push(instanciar('resultado', i, diaInicio, actor, [a1, a2], (p) => opcional('resultado', i, p, 5), ocupacao));
  });

  /* ----- Elogios y dudas de tráfico desde los primeros días (variedad en el feed) */

  const rElog = prng('elogios');
  const elogActores = [...porTipo('empolgado').slice(4, 6), ...porTipo('duvida').slice(12, 14)];
  elogActores.forEach((actor, i) => {
    const a1 = sortearPersona(rElog, ['empolgado', 'activo', 'veterano'], new Set([actor.id]));
    if (!a1) return;
    instanciasGerais.push(instanciar('elogio', i, 1 + (i % 4), actor, [a1], (p) => opcional('elogio', i, p, 2), ocupacao));
  });

  const rTra = prng('trafico');
  const traActores = [...porTipo('duvida').slice(0, 2), ...porTipo('empolgado').slice(6, 8)];
  traActores.forEach((actor, i) => {
    const a1 = sortearPersona(rTra, ['veterano', 'activo', 'empolgado'], new Set([actor.id]));
    if (!a1) return;
    instanciasGerais.push(instanciar('duvida-trafico', i, 1 + (i % 4), actor, [a1], (p) => opcional('duvida-trafico', i, p, 3), ocupacao));
  });

  /* ----- Charlas sueltas durante todo el plan (hiperactivos cada 2 días) */

  const rCha = prng('charlas');
  let nCha = 0;
  const charladores: Persona[] = [];
  porTipo('activo').forEach((p) => charladores.push(p, p)); // hiperactivos, dos veces
  for (let dia = 2; dia <= 14; dia++) {
    const actor = charladores[(dia - 2) % charladores.length];
    const a1 = sortearPersona(rCha, ['empolgado', 'duvida', 'travado', 'veterano', 'nicho'], new Set([actor.id]));
    if (!a1) continue;
    instanciasGerais.push(instanciar('charla', nCha++, dia, actor, [a1], (_p) => false, ocupacao));
  }

  // fechamento da onda 3: mais duas charlas no último dia, para o feed não esfriar
  for (let k = 0; k < 2; k++) {
    const actor = sortearPersona(rCha, ['empolgado', 'duvida'], new Set(['p69', 'p70']));
    if (!actor) continue;
    const a1 = sortearPersona(rCha, ['veterano', 'activo', 'empolgado'], new Set([actor.id]));
    if (!a1) continue;
    instanciasGerais.push(instanciar('charla', nCha++, 14, actor, [a1], (_p) => false, ocupacao));
  }

  /* ----- Tareas dinámicas: responder y dar likes a miembros reales.
     Cupos crecen por onda: nada de respuesta robótica en el día 1. */

  for (let dia = 1; dia <= 14; dia++) {
    const onda = dia <= 4 ? 1 : dia <= 9 ? 2 : 3;
    dinamicas.push({ dia, tipo: 'respuesta-real', cupo: onda === 1 ? 1 : onda === 2 ? 3 : 2 });
    dinamicas.push({ dia, tipo: 'like-real', cupo: onda === 1 ? 3 : onda === 2 ? 6 : 5 });
  }

  /* ----- Colisões: mesma persona no mesmo día, a menos de 6h de distância,
     não posta dos veces. Se não der para acomodar em outra hora da janela,
     a instância inteira sai do plano (é uma charla a menos, não um bug). */

  const ocupado = new Map<string, number[]>(); // `${personaId}:${dia}` -> horas
  const mantidas: SimEvento[][] = [];
  for (const inst of instanciasGerais) {
    const post = inst.find((e) => e.acao === 'post');
    if (!post) {
      mantidas.push(inst);
      continue;
    }
    const chave = `${post.personaId}:${post.dia}`;
    const horas = ocupado.get(chave) ?? [];
    const conflito = horas.some((h) => Math.abs(h - post.hora) < 6);
    if (conflito) {
      const persona = personaPorId(post.personaId)!;
      // comentários do mismo día que vêm depois do post: a hora nova não pode
      // passar da menor deles (a conversa continua depois da publicación)
      const seguidores = inst.filter((e) => e !== post && e.dia === post.dia && e.hora >= post.hora);
      const teto = seguidores.length ? Math.min(...seguidores.map((e) => e.hora)) : 23;
      const candidatas = persona.horas
        .filter(([a, b]) => b > a)
        .flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => a + i))
        .filter((h) => h <= teto && h <= 23 && !horas.some((x) => Math.abs(x - h) < 6));
      if (!candidatas.length) continue; // instância descartada
      post.hora = candidatas[0];
    }
    ocupado.set(chave, [...(ocupado.get(chave) ?? []), post.hora]);
    mantidas.push(inst);
  }

  const eventos = mantidas.flat();

  /* ----- Sanidade: comentários sem post anterior, horas fuera de rango */

  const ids = new Set(eventos.map((e) => e.id));
  const ok = eventos.filter((e) => !e.dependeDe || ids.has(e.dependeDe));
  if (ok.length !== eventos.length) throw new Error('Plano con comentarios huérfanos.');
  for (const e of ok) {
    if (e.dia < 1 || e.dia > 14) throw new Error(`Evento fuera de rango: ${e.id} (día ${e.dia})`);
    if (e.hora < 0 || e.hora > 23) throw new Error(`Hora fuera de rango: ${e.id}`);
  }

  ok.sort((a, b) => a.dia - b.dia || a.hora - b.hora || a.id.localeCompare(b.id));
  return { eventos: ok, dinamicas };
}

let cache: ReturnType<typeof construirPlano> | null = null;

/** El plan completo (estable en memoria de la función, igual en cada arranque). */
export function plano() {
  if (!cache) cache = construirPlano();
  return cache;
}

/** Eventos que já deveriam ter rodado até (dia, hora) e ainda não constam no log. */
export function eventosVencidos(dia: number, hora: number, executados: Set<string>) {
  return plano().eventos.filter((e) => (e.dia < dia || (e.dia === dia && e.hora <= hora)) && !executados.has(e.id));
}

export function tarefasDoDia(dia: number) {
  return plano().dinamicas.filter((t) => t.dia === dia);
}

/** Persona de un evento (o null si desapareció de la configuración). */
export function personaDoEvento(e: SimEvento) {
  return personaPorId(e.personaId);
}

/** CSV con el mapa de arcos por bot y por día (para la planilha de control). */
export function csvEventos() {
  const linhas = ['arco,instancia,paso,dia,hora,persona,nombre,accion,espacio,categoria,opcional'];
  for (const e of plano().eventos) {
    const p = personaPorId(e.personaId);
    linhas.push(
      [e.arco, e.instancia, e.paso, e.dia, e.hora, e.personaId, `"${p?.nombre ?? e.personaId}"`, e.acao, e.espacio ?? '', e.categoria ?? '', e.opcional ? 'si' : ''].join(','),
    );
  }
  return linhas.join('\n');
}

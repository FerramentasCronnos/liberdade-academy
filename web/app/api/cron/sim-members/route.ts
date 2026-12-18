import { NextResponse } from 'next/server';
import { ativado, diaAtual, ejecutarCiclo, informe } from '@/lib/sim-members/motor';
import { csvEventos } from '@/lib/sim-members/plano';

/**
 * Ciclo dos membros simulados da comunidade.
 *
 * GET (cron, Bearer CRON_SECRET): executa os eventos vencidos do plano de 14
 * dias. Ligado por SIM_MEMBERS_ENABLED=1 e SIM_MEMBERS_START (ISO do día 1).
 *
 * Query params:
 *  - informe=1   métricas das últimas 24h para o relatório diário;
 *  - plano=1     CSV com o mapa de arcos por bot e por día (planilha);
 *  - prueba=1    gera as mensagens dos próximos eventos SEM publicar (preview).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  // aceita o CRON_SECRET (cron da Vercel) e o SIM_TICK_KEY (gatilho externo)
  const tokens = [process.env.CRON_SECRET, process.env.SIM_TICK_KEY].filter(Boolean);
  // no preview o deploy já tem proteção do Vercel: libera testes manuais
  const preview = process.env.VERCEL_ENV === 'preview';
  const auth = request.headers.get('authorization');
  if (!preview && tokens.length && !tokens.some((t) => auth === `Bearer ${t}`)) {
    return NextResponse.json({ message: 'No autorizado.' }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;

  if (params.get('plano') === '1') {
    return new NextResponse(csvEventos(), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
  }

  if (params.get('informe') === '1') {
    return NextResponse.json(await informe());
  }

  const prueba = params.get('prueba') === '1';
  if (!prueba && !ativado()) {
    return NextResponse.json({ ok: false, mensaje: 'SIM_MEMBERS_ENABLED no está en 1 (o falta OPENROUTER_API_KEY).', dia: diaAtual() }, { status: 200 });
  }
  if (!prueba && !diaAtual()) {
    return NextResponse.json({ ok: true, mensaje: 'Plan fora da janela de 14 días.', dia: null });
  }

  try {
    // en prueba sin plan arrancado, simulamos el día 1: nadie publica nada
    const resultados = await ejecutarCiclo({ prueba, diaForzado: prueba ? (diaAtual() ?? 1) : undefined, forcar: params.get('forcar') === '1' });
    return NextResponse.json({ ok: true, prueba, dia: diaAtual(), resultados });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error('[sim-members] ciclo', msg);
    return NextResponse.json({ ok: false, error: msg.slice(0, 300) }, { status: 400 });
  }
}

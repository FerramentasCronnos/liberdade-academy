import assert from 'node:assert/strict';
import { test } from 'node:test';
import { csvEventos, plano } from './plano';
import { PERSONAS, emailDaPersona } from './personas';

test('o plano é determinístico entre execuções', () => {
  const a = plano();
  // reconstrói forçando nova montagem
  // (o cache da função é por módulo; comparamos o CSV gerado duas vezes)
  const csv1 = csvEventos();
  const csv2 = csvEventos();
  assert.equal(csv1, csv2);
  assert.ok(a.eventos.length > 200, `plano muito pequeno: ${a.eventos.length}`);
});

test('70 personas com a distribuição obrigatória (não uniforme)', () => {
  assert.equal(PERSONAS.length, 70);
  const porTipo = PERSONAS.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.tipo]: (acc[p.tipo] ?? 0) + 1 }), {});
  assert.equal(porTipo.veterano, 8);
  assert.equal(porTipo.empolgado, 20);
  assert.equal(porTipo.duvida, 17);
  assert.equal(porTipo.travado, 8);
  assert.equal(porTipo.curioso, 6);
  assert.equal(porTipo.nicho, 5);
  assert.equal(porTipo.cetico, 4);
  assert.equal(porTipo.activo, 2);
});

test('emails das personas são únicos', () => {
  const emails = PERSONAS.map(emailDaPersona);
  assert.equal(new Set(emails).size, emails.length);
  assert.ok(emails.every((e) => e.endsWith('@sim.liberdade.academy')));
});

test('todos os eventos do plano são válidos', () => {
  const { eventos } = plano();
  const ids = new Set(eventos.map((e) => e.id));
  for (const e of eventos) {
    assert.ok(e.dia >= 1 && e.dia <= 14, `${e.id} fora dos 14 días`);
    assert.ok(e.hora >= 0 && e.hora <= 23, `${e.id} hora inválida`);
    if (e.acao === 'post') assert.ok(e.espacio, `${e.id} post sem espaço`);
    if (e.acao === 'comentario') assert.ok(e.dependeDe && ids.has(e.dependeDe), `${e.id} comentário órfão`);
    assert.ok(PERSONAS.some((p) => p.id === e.personaId), `${e.id} persona desconocida`);
  }
});

test('as 3 ondas têm movimento todos os días', () => {
  const { eventos, dinamicas } = plano();
  for (let dia = 1; dia <= 14; dia++) {
    const noDia = eventos.filter((e) => e.dia === dia);
    assert.ok(noDia.length >= 5, `día ${dia} com poucos eventos: ${noDia.length}`);
    assert.ok(dinamicas.some((t) => t.dia === dia && t.tipo === 'respuesta-real'));
    assert.ok(dinamicas.some((t) => t.dia === dia && t.tipo === 'like-real'));
  }
  // nenhum persona faz dos posts el mismo día a menos de 6h de distancia
  const posts = eventos.filter((e) => e.acao === 'post');
  for (const e of posts) {
    for (const o of posts) {
      if (o === e || o.personaId !== e.personaId || o.dia !== e.dia) continue;
      assert.ok(Math.abs(o.hora - e.hora) >= 6, `persona ${e.personaId} com dos posts muy juntos el día ${e.dia}`);
    }
  }
});

test('travados têm arco de desánimo e céticos terminam defendiendo (onda 3)', () => {
  const { eventos } = plano();
  const ceticoFinal = eventos.filter((e) => e.arco === 'cetico-defensor' && e.paso === 3);
  assert.equal(ceticoFinal.length, 4);
  assert.ok(ceticoFinal.every((e) => e.dia >= 8 && e.dia <= 11));
  const resultados = eventos.filter((e) => e.arco === 'resultado' && e.paso === 0);
  assert.ok(resultados.some((e) => e.dia >= 5 && e.dia <= 7), 'faltam pequenas vitórias na onda 2');
  assert.ok(resultados.filter((e) => e.dia >= 10).length >= 7, 'grosso dos resultados fora da onda 3');
});

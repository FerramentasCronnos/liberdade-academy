import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankingScore, sortRanking, totalSales } from './ranking-score';

const none = { sales: 0, posts: 0, comments: 0, likesReceived: 0, likesGiven: 0 };

test('soma vendas e interações', () => {
  assert.equal(rankingScore(none), 0);
  assert.equal(rankingScore({ sales: 2, posts: 1, comments: 3, likesReceived: 4, likesGiven: 5 }), 218);
});

test('uma venda vale mais do que bastante interação', () => {
  const active = rankingScore({ ...none, posts: 10, comments: 20, likesReceived: 10, likesGiven: 10 });
  assert.ok(rankingScore({ ...none, sales: 1 }) > active);
});

test('vendas de fora da Hotmart somam com as da Hotmart', () => {
  assert.equal(totalSales({ salesMade: 0, salesManual: 23 }), 23);
  assert.equal(totalSales({ salesMade: 5, salesManual: 23 }), 28);
  assert.equal(totalSales({ salesMade: 5, salesManual: 0 }), 5);
});

test('ordena por pontos, desempata por vendas e nome, e tira quem não pontuou', () => {
  const order = sortRanking([
    { name: 'Zoe', score: 100, salesCount: 0 },
    { name: 'Sin puntos', score: 0, salesCount: 0 },
    { name: 'Beto', score: 5, salesCount: 0 },
    { name: 'Vendedora', score: 100, salesCount: 1 },
    { name: 'Ana', score: 5, salesCount: 0 },
  ]).map((u) => u.name);
  assert.deepEqual(order, ['Vendedora', 'Zoe', 'Ana', 'Beto']);
});

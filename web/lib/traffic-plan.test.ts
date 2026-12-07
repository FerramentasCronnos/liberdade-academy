import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetPlan, decideScale, decideTest, phaseBudget } from './traffic-plan';

test('orçamento por fase sai da comissão', () => {
  const b = phaseBudget(60);
  assert.equal(b.testDaily, 20);
  assert.equal(b.testTotal, 40);
  assert.equal(b.preDaily, 180);
  assert.equal(b.preTotal, 360);
  assert.equal(b.scaleDailyEach, 180);
  assert.equal(b.scaleDailyMin, 1080);
  assert.equal(b.scaleDailyMax, 1800);
});

test('quantos anúncios dá para testar', () => {
  const p = budgetPlan(500, 60);
  assert.equal(p.testsWithAll, 12);
  assert.equal(p.testsKeepingPreScale, 3);
  assert.equal(p.coversPreScale, true);
  assert.equal(p.minimumToStart, 400);
  assert.equal(budgetPlan(100, 60).coversPreScale, false);
  assert.equal(budgetPlan(100, 60).testsKeepingPreScale, 0);
});

test('regras da prova e da pré-escala', () => {
  assert.equal(decideTest(1, 2).verdict, 'avanza');
  assert.equal(decideTest(1, 1).verdict, 'pausa');
  assert.equal(decideTest(2, 3).verdict, 'avanza');
  assert.equal(decideTest(2, 2).verdict, 'pausa');
});

test('regra diária da escala pelo CAC máximo', () => {
  assert.equal(decideScale({ spend: 100, sales: 3, daysMissed: 0, maxCac: 50 }).verdict, 'aumenta');
  assert.equal(decideScale({ spend: 200, sales: 3, daysMissed: 0, maxCac: 50 }).verdict, 'reduce');
  assert.equal(decideScale({ spend: 200, sales: 0, daysMissed: 2, maxCac: 50 }).verdict, 'pausa');
});

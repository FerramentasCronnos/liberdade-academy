import { test } from 'node:test';
import assert from 'node:assert/strict';
import { presellLinks } from './presell-link';

test('uma presell (formato antigo) e várias por tipo de tráfego (env nova)', () => {
  process.env.BANK_OFFERS_PRESELL_LINKS = JSON.stringify({ sodapeak: 'https://a', 'ayuno-plan': 'https://old' });
  process.env.BANK_OFFERS_PRESELL_LINKS_2 = JSON.stringify({ mva: { DR: 'https://dr', X1: 'https://x1' }, 'ayuno-plan': { DR: 'https://new' } });
  assert.deepEqual(presellLinks('sodapeak'), [{ label: '', url: 'https://a' }]);
  assert.deepEqual(presellLinks('mva'), [{ label: 'DR', url: 'https://dr' }, { label: 'X1', url: 'https://x1' }]);
  assert.deepEqual(presellLinks('ayuno-plan'), [{ label: 'DR', url: 'https://new' }]);
  assert.deepEqual(presellLinks('nada'), []);
});

test('terceira env soma e vence as anteriores', () => {
  process.env.BANK_OFFERS_PRESELL_LINKS = JSON.stringify({ sodapeak: 'https://a' });
  process.env.BANK_OFFERS_PRESELL_LINKS_2 = JSON.stringify({ mva: { DR: 'https://dr' }, sodapeak: 'https://b' });
  process.env.BANK_OFFERS_PRESELL_LINKS_3 = JSON.stringify({ horosfy: 'https://h', sodapeak: 'https://c' });
  assert.deepEqual(presellLinks('horosfy'), [{ label: '', url: 'https://h' }]);
  assert.deepEqual(presellLinks('sodapeak'), [{ label: '', url: 'https://c' }]);
  assert.deepEqual(presellLinks('mva'), [{ label: 'DR', url: 'https://dr' }]);
  delete process.env.BANK_OFFERS_PRESELL_LINKS_3;
});

test('quarta env (ou maior) vence a terceira no mesmo slug', () => {
  process.env.BANK_OFFERS_PRESELL_LINKS = JSON.stringify({ '101-patas': 'https://a' });
  process.env.BANK_OFFERS_PRESELL_LINKS_3 = JSON.stringify({ '101-patas': 'https://c', horosfy: 'https://h' });
  process.env.BANK_OFFERS_PRESELL_LINKS_4 = JSON.stringify({ '101-patas': 'https://d' });
  assert.deepEqual(presellLinks('101-patas'), [{ label: '', url: 'https://d' }]);
  assert.deepEqual(presellLinks('horosfy'), [{ label: '', url: 'https://h' }]);
  delete process.env.BANK_OFFERS_PRESELL_LINKS_3;
  delete process.env.BANK_OFFERS_PRESELL_LINKS_4;
});

test('env inválida não derruba a página', () => {
  process.env.BANK_OFFERS_PRESELL_LINKS = '{quebrado';
  process.env.BANK_OFFERS_PRESELL_LINKS_2 = '';
  assert.deepEqual(presellLinks('sodapeak'), []);
});

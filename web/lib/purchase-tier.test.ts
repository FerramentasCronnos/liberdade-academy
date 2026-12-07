import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canSeeSupplementOffers, franquiciaOfferUrl, isSupplementOffer } from './purchase-tier';

test('suplemento = Bank Offer da categoria saude', () => {
  assert.equal(isSupplementOffer({ marketplace: 'bank_offers', category: 'saude' }), true);
  assert.equal(isSupplementOffer({ marketplace: 'bank_offers', category: 'digital' }), false);
  assert.equal(isSupplementOffer({ marketplace: 'bank_offers', category: 'infoapp' }), false);
  assert.equal(isSupplementOffer({ marketplace: 'tiktok_shop', category: 'saude' }), false);
});

test('só Franquia, Golden e admin veem os suplementos', () => {
  assert.equal(canSeeSupplementOffers(null), false);
  assert.equal(canSeeSupplementOffers({ purchaseTier: 'main' }), false);
  assert.equal(canSeeSupplementOffers({ purchaseTier: 'up1' }), true);
  assert.equal(canSeeSupplementOffers({ purchaseTier: 'up2' }), true);
  assert.equal(canSeeSupplementOffers({ purchaseTier: 'main', isAdmin: true }), true);
});

test('link da Franquia mantém sck/ab e diz a oferta e que veio do catálogo', () => {
  const url = new URL(franquiciaOfferUrl('sodapeak'));
  assert.equal(url.origin + url.pathname, 'https://ups.s4accelerator.com/');
  assert.equal(url.searchParams.get('sck'), 'up1s-blanca');
  assert.equal(url.searchParams.get('ab'), 'a');
  assert.equal(url.searchParams.get('utm_source'), 'catalogo');
  assert.equal(url.searchParams.get('utm_content'), 'sodapeak');
});

-- Preços e comissão reais da Hotmart (conferidos em 15/12/2026).
-- Tamefy (slug 101-patas): planos de US$ 4,99 (semanal) a US$ 29,99 (trimestral).
UPDATE "Product" SET
  "price" = 4.99,
  "priceMax" = 29.99,
  "updatedAt" = NOW()
WHERE "marketplace" = 'bank_offers' AND "externalId" = '101-patas';

-- Ayuno Plan: plano em dólar, US$ 13,50 com comissão de US$ 5,83. Os planos semanal e trimestral estão em
-- reais na Hotmart (R$ 6 e R$ 35) e pagam menos; ficam fora porque a oferta é exibida em dólar.
UPDATE "Product" SET
  "price" = 13.5,
  "priceMax" = NULL,
  "commissionAmount" = 5.83,
  "commissionAmountMax" = NULL,
  "updatedAt" = NOW()
WHERE "marketplace" = 'bank_offers' AND "externalId" = 'ayuno-plan';

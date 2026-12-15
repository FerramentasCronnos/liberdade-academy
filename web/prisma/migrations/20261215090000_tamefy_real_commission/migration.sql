-- Tamefy (slug 101-patas): comissão real por venda da Hotmart, de US$ 2,00 (plano semanal) a US$ 13,26 (trimestral).
-- Antes saía 80% sobre US$ 37–97. O valor fixo tem prioridade sobre o percentual.
UPDATE "Product" SET
  "commissionAmount" = 2,
  "commissionAmountMax" = 13.26,
  "updatedAt" = NOW()
WHERE "marketplace" = 'bank_offers' AND "externalId" = '101-patas';

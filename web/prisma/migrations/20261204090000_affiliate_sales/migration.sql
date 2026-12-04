-- Vendas de afiliado (comissões da Hotmart): base do Ranking, que só pontua quem vende.
CREATE TABLE IF NOT EXISTS "AffiliateSale" (
  "id" TEXT NOT NULL,
  "transaction" TEXT NOT NULL,
  "affiliateEmail" TEXT NOT NULL,
  "affiliateName" TEXT NOT NULL DEFAULT '',
  "productName" TEXT NOT NULL DEFAULT '',
  "commission" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT '',
  "soldAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AffiliateSale_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AffiliateSale_transaction_affiliateEmail_key" ON "AffiliateSale"("transaction", "affiliateEmail");
CREATE INDEX IF NOT EXISTS "AffiliateSale_affiliateEmail_idx" ON "AffiliateSale"("affiliateEmail");

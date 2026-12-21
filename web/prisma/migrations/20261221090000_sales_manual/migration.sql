-- Vendas em checkouts sem integração, informadas pelo admin (somam com as da Hotmart).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "salesManual" INTEGER NOT NULL DEFAULT 0;

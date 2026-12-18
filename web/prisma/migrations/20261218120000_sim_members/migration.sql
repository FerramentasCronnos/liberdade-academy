-- Membros simulados da comunidade: registro do que cada passo de arco publicou,
-- para dar continuidade às conversas (comentário no post criado pelo passo anterior).
CREATE TABLE "SimMemberLog" (
    "id" TEXT NOT NULL,
    "eventoId" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "dia" INTEGER NOT NULL,
    "acao" TEXT NOT NULL,
    "postId" TEXT,
    "comentarioId" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'ok',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "SimMemberLog_eventoId_key" ON "SimMemberLog"("eventoId");
CREATE INDEX "SimMemberLog_dia_createdAt_idx" ON "SimMemberLog"("dia", "createdAt");

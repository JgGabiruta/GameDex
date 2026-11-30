-- =============================================================================
-- GameDex — ordem das plataformas de cada jogo e curtidas "de base" do diário
-- =============================================================================

-- AlterTable: ordem da plataforma no jogo (1 = principal), como em jogo_genero.
-- Linhas já existentes recebem a ordem pelo id da plataforma.
ALTER TABLE "jogo_plataforma" ADD COLUMN "ordem" INTEGER;

UPDATE "jogo_plataforma" AS jp
SET "ordem" = o."rn"
FROM (
  SELECT "id_jogo", "id_plataforma",
         ROW_NUMBER() OVER (PARTITION BY "id_jogo" ORDER BY "id_plataforma") AS "rn"
  FROM "jogo_plataforma"
) AS o
WHERE jp."id_jogo" = o."id_jogo" AND jp."id_plataforma" = o."id_plataforma";

ALTER TABLE "jogo_plataforma" ALTER COLUMN "ordem" SET NOT NULL;

-- AlterTable: curtidas herdadas dos dados de exemplo (somadas às curtidas reais).
ALTER TABLE "registro_diario" ADD COLUMN "curtidas_base" INTEGER NOT NULL DEFAULT 0;

-- Restrições CHECK (escritas à mão)
ALTER TABLE "jogo_plataforma"
  ADD CONSTRAINT "jogo_plataforma_ordem_check" CHECK ("ordem" >= 1);

ALTER TABLE "registro_diario"
  ADD CONSTRAINT "registro_diario_curtidas_base_check" CHECK ("curtidas_base" >= 0);

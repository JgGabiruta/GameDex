-- =============================================================================
-- GameDex — migration inicial (gerada pelo Prisma a partir do schema.prisma)
-- As restrições CHECK do final do arquivo foram escritas à mão, pois o Prisma
-- não consegue expressá-las no schema.
-- =============================================================================

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "usuario" (
    "id_usuario" SERIAL NOT NULL,
    "nome_completo" VARCHAR(120) NOT NULL,
    "username" VARCHAR(40) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "senha_hash" VARCHAR(255) NOT NULL,
    "bio" TEXT,
    "avatar_url" VARCHAR(255),
    "perfil_acesso" VARCHAR(20) NOT NULL DEFAULT 'usuario',
    "data_criacao" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lista_desejo_atualizada_em" TIMESTAMPTZ(3),

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "seguidor" (
    "id_seguidor" INTEGER NOT NULL,
    "id_seguido" INTEGER NOT NULL,
    "data_seguimento" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seguidor_pkey" PRIMARY KEY ("id_seguidor","id_seguido")
);

-- CreateTable
CREATE TABLE "jogo" (
    "id_jogo" SERIAL NOT NULL,
    "api_externa_id" VARCHAR(50) NOT NULL,
    "titulo" VARCHAR(180) NOT NULL,
    "sinopse" TEXT,
    "ano_lancamento" INTEGER,
    "desenvolvedora" VARCHAR(120),
    "publicadora" VARCHAR(120),
    "capa_url" VARCHAR(255),
    "banner_url" VARCHAR(255),
    "tempo_medio_horas" DECIMAL(5,1),
    "nota_media_geral" DECIMAL(2,1),
    "total_avaliacoes" INTEGER NOT NULL DEFAULT 0,
    "registros_semana" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "jogo_pkey" PRIMARY KEY ("id_jogo")
);

-- CreateTable
CREATE TABLE "plataforma" (
    "id_plataforma" SERIAL NOT NULL,
    "nome" VARCHAR(60) NOT NULL,
    "fabricante" VARCHAR(60),

    CONSTRAINT "plataforma_pkey" PRIMARY KEY ("id_plataforma")
);

-- CreateTable
CREATE TABLE "genero" (
    "id_genero" SERIAL NOT NULL,
    "nome" VARCHAR(60) NOT NULL,

    CONSTRAINT "genero_pkey" PRIMARY KEY ("id_genero")
);

-- CreateTable
CREATE TABLE "tag" (
    "id_tag" SERIAL NOT NULL,
    "nome" VARCHAR(40) NOT NULL,

    CONSTRAINT "tag_pkey" PRIMARY KEY ("id_tag")
);

-- CreateTable
CREATE TABLE "jogo_plataforma" (
    "id_jogo" INTEGER NOT NULL,
    "id_plataforma" INTEGER NOT NULL,

    CONSTRAINT "jogo_plataforma_pkey" PRIMARY KEY ("id_jogo","id_plataforma")
);

-- CreateTable
CREATE TABLE "jogo_genero" (
    "id_jogo" INTEGER NOT NULL,
    "id_genero" INTEGER NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "jogo_genero_pkey" PRIMARY KEY ("id_jogo","id_genero")
);

-- CreateTable
CREATE TABLE "registro_diario" (
    "id_registro" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_jogo" INTEGER NOT NULL,
    "id_plataforma_jogada" INTEGER,
    "status" VARCHAR(20) NOT NULL,
    "nota" DECIMAL(2,1),
    "resenha" TEXT NOT NULL DEFAULT '',
    "contem_spoilers" BOOLEAN NOT NULL DEFAULT false,
    "data_conclusao" TIMESTAMPTZ(3),
    "data_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data_inicio" TIMESTAMPTZ(3),
    "horas_jogadas" DECIMAL(6,1),
    "compartilhado_feed" BOOLEAN NOT NULL DEFAULT true,
    "data_atualizacao" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registro_diario_pkey" PRIMARY KEY ("id_registro")
);

-- CreateTable
CREATE TABLE "registro_tag" (
    "id_registro" INTEGER NOT NULL,
    "id_tag" INTEGER NOT NULL,

    CONSTRAINT "registro_tag_pkey" PRIMARY KEY ("id_registro","id_tag")
);

-- CreateTable
CREATE TABLE "interacao_resenha" (
    "id_interacao" SERIAL NOT NULL,
    "id_registro" INTEGER NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "tipo" VARCHAR(15) NOT NULL,
    "texto_comentario" TEXT,
    "data_interacao" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interacao_resenha_pkey" PRIMARY KEY ("id_interacao")
);

-- CreateTable
CREATE TABLE "lista" (
    "id_lista" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "descricao" TEXT NOT NULL DEFAULT '',
    "publica" BOOLEAN NOT NULL DEFAULT true,
    "data_criacao" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data_atualizacao" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lista_pkey" PRIMARY KEY ("id_lista")
);

-- CreateTable
CREATE TABLE "lista_jogo" (
    "id_lista" INTEGER NOT NULL,
    "id_jogo" INTEGER NOT NULL,
    "ordem" INTEGER NOT NULL,
    "observacao" VARCHAR(255),

    CONSTRAINT "lista_jogo_pkey" PRIMARY KEY ("id_lista","id_jogo")
);

-- CreateTable
CREATE TABLE "lista_desejo" (
    "id_usuario" INTEGER NOT NULL,
    "id_jogo" INTEGER NOT NULL,
    "data_adicao" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lista_desejo_pkey" PRIMARY KEY ("id_usuario","id_jogo")
);

-- CreateTable
CREATE TABLE "lista_salva" (
    "id_usuario" INTEGER NOT NULL,
    "id_lista" INTEGER NOT NULL,
    "data_salvamento" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lista_salva_pkey" PRIMARY KEY ("id_usuario","id_lista")
);

-- CreateTable
CREATE TABLE "usuario_jogo_favorito" (
    "id_usuario" INTEGER NOT NULL,
    "id_jogo" INTEGER NOT NULL,
    "posicao" INTEGER NOT NULL,

    CONSTRAINT "usuario_jogo_favorito_pkey" PRIMARY KEY ("id_usuario","id_jogo")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_username_key" ON "usuario"("username");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE INDEX "seguidor_id_seguido_idx" ON "seguidor"("id_seguido");

-- CreateIndex
CREATE UNIQUE INDEX "jogo_api_externa_id_key" ON "jogo"("api_externa_id");

-- CreateIndex
CREATE UNIQUE INDEX "plataforma_nome_key" ON "plataforma"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "genero_nome_key" ON "genero"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "tag_nome_key" ON "tag"("nome");

-- CreateIndex
CREATE INDEX "jogo_plataforma_id_plataforma_idx" ON "jogo_plataforma"("id_plataforma");

-- CreateIndex
CREATE INDEX "jogo_genero_id_genero_idx" ON "jogo_genero"("id_genero");

-- CreateIndex
CREATE INDEX "registro_diario_id_jogo_idx" ON "registro_diario"("id_jogo");

-- CreateIndex
CREATE INDEX "registro_diario_data_atualizacao_idx" ON "registro_diario"("data_atualizacao");

-- CreateIndex
CREATE UNIQUE INDEX "registro_diario_id_usuario_id_jogo_key" ON "registro_diario"("id_usuario", "id_jogo");

-- CreateIndex
CREATE INDEX "registro_tag_id_tag_idx" ON "registro_tag"("id_tag");

-- CreateIndex
CREATE INDEX "interacao_resenha_id_registro_tipo_idx" ON "interacao_resenha"("id_registro", "tipo");

-- CreateIndex
CREATE INDEX "interacao_resenha_id_usuario_idx" ON "interacao_resenha"("id_usuario");

-- CreateIndex
CREATE UNIQUE INDEX "interacao_resenha_curtida_unica" ON "interacao_resenha"("id_registro", "id_usuario") WHERE (tipo = 'curtida');

-- CreateIndex
CREATE INDEX "lista_id_usuario_idx" ON "lista"("id_usuario");

-- CreateIndex
CREATE INDEX "lista_data_atualizacao_idx" ON "lista"("data_atualizacao");

-- CreateIndex
CREATE INDEX "lista_jogo_id_jogo_idx" ON "lista_jogo"("id_jogo");

-- CreateIndex
CREATE INDEX "lista_desejo_id_jogo_idx" ON "lista_desejo"("id_jogo");

-- CreateIndex
CREATE INDEX "lista_salva_id_lista_idx" ON "lista_salva"("id_lista");

-- CreateIndex
CREATE INDEX "usuario_jogo_favorito_id_jogo_idx" ON "usuario_jogo_favorito"("id_jogo");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_jogo_favorito_id_usuario_posicao_key" ON "usuario_jogo_favorito"("id_usuario", "posicao");

-- AddForeignKey
ALTER TABLE "seguidor" ADD CONSTRAINT "seguidor_id_seguidor_fkey" FOREIGN KEY ("id_seguidor") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seguidor" ADD CONSTRAINT "seguidor_id_seguido_fkey" FOREIGN KEY ("id_seguido") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jogo_plataforma" ADD CONSTRAINT "jogo_plataforma_id_jogo_fkey" FOREIGN KEY ("id_jogo") REFERENCES "jogo"("id_jogo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jogo_plataforma" ADD CONSTRAINT "jogo_plataforma_id_plataforma_fkey" FOREIGN KEY ("id_plataforma") REFERENCES "plataforma"("id_plataforma") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jogo_genero" ADD CONSTRAINT "jogo_genero_id_jogo_fkey" FOREIGN KEY ("id_jogo") REFERENCES "jogo"("id_jogo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jogo_genero" ADD CONSTRAINT "jogo_genero_id_genero_fkey" FOREIGN KEY ("id_genero") REFERENCES "genero"("id_genero") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_id_jogo_fkey" FOREIGN KEY ("id_jogo") REFERENCES "jogo"("id_jogo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_id_plataforma_jogada_fkey" FOREIGN KEY ("id_plataforma_jogada") REFERENCES "plataforma"("id_plataforma") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_tag" ADD CONSTRAINT "registro_tag_id_registro_fkey" FOREIGN KEY ("id_registro") REFERENCES "registro_diario"("id_registro") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_tag" ADD CONSTRAINT "registro_tag_id_tag_fkey" FOREIGN KEY ("id_tag") REFERENCES "tag"("id_tag") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacao_resenha" ADD CONSTRAINT "interacao_resenha_id_registro_fkey" FOREIGN KEY ("id_registro") REFERENCES "registro_diario"("id_registro") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacao_resenha" ADD CONSTRAINT "interacao_resenha_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista" ADD CONSTRAINT "lista_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_jogo" ADD CONSTRAINT "lista_jogo_id_lista_fkey" FOREIGN KEY ("id_lista") REFERENCES "lista"("id_lista") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_jogo" ADD CONSTRAINT "lista_jogo_id_jogo_fkey" FOREIGN KEY ("id_jogo") REFERENCES "jogo"("id_jogo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_desejo" ADD CONSTRAINT "lista_desejo_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_desejo" ADD CONSTRAINT "lista_desejo_id_jogo_fkey" FOREIGN KEY ("id_jogo") REFERENCES "jogo"("id_jogo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_salva" ADD CONSTRAINT "lista_salva_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_salva" ADD CONSTRAINT "lista_salva_id_lista_fkey" FOREIGN KEY ("id_lista") REFERENCES "lista"("id_lista") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_jogo_favorito" ADD CONSTRAINT "usuario_jogo_favorito_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_jogo_favorito" ADD CONSTRAINT "usuario_jogo_favorito_id_jogo_fkey" FOREIGN KEY ("id_jogo") REFERENCES "jogo"("id_jogo") ON DELETE CASCADE ON UPDATE CASCADE;

-- =============================================================================
-- Restrições CHECK (escritas à mão — regras de negócio garantidas pelo banco)
-- =============================================================================

-- Ninguém segue a si mesmo.
ALTER TABLE "seguidor"
  ADD CONSTRAINT "seguidor_nao_segue_a_si_mesmo_check" CHECK ("id_seguidor" <> "id_seguido");

-- Média da comunidade entre 0 e 5; contadores nunca negativos.
ALTER TABLE "jogo"
  ADD CONSTRAINT "jogo_nota_media_geral_check" CHECK ("nota_media_geral" IS NULL OR "nota_media_geral" BETWEEN 0 AND 5),
  ADD CONSTRAINT "jogo_total_avaliacoes_check" CHECK ("total_avaliacoes" >= 0),
  ADD CONSTRAINT "jogo_registros_semana_check" CHECK ("registros_semana" >= 0);

-- Status do diário, nota de 0,5 a 5 (de meia em meia) e horas não negativas.
ALTER TABLE "registro_diario"
  ADD CONSTRAINT "registro_diario_status_check"
    CHECK ("status" IN ('jogando', 'zerado', 'abandonado', 'quero_jogar')),
  ADD CONSTRAINT "registro_diario_nota_check"
    CHECK ("nota" IS NULL OR ("nota" BETWEEN 0.5 AND 5 AND "nota" * 2 = TRUNC("nota" * 2))),
  ADD CONSTRAINT "registro_diario_quero_jogar_sem_nota_check"
    CHECK ("status" <> 'quero_jogar' OR "nota" IS NULL),
  ADD CONSTRAINT "registro_diario_horas_jogadas_check"
    CHECK ("horas_jogadas" IS NULL OR "horas_jogadas" >= 0);

-- Interações: curtida ou comentário (comentário sempre tem texto).
ALTER TABLE "interacao_resenha"
  ADD CONSTRAINT "interacao_resenha_tipo_check" CHECK ("tipo" IN ('curtida', 'comentario')),
  ADD CONSTRAINT "interacao_resenha_comentario_com_texto_check"
    CHECK ("tipo" <> 'comentario' OR ("texto_comentario" IS NOT NULL AND LENGTH("texto_comentario") > 0));

-- Ordem dos jogos numa lista começa em 1.
ALTER TABLE "lista_jogo"
  ADD CONSTRAINT "lista_jogo_ordem_check" CHECK ("ordem" >= 1);

-- Ordem dos gêneros de um jogo começa em 1 (1 = gênero principal).
ALTER TABLE "jogo_genero"
  ADD CONSTRAINT "jogo_genero_ordem_check" CHECK ("ordem" >= 1);

-- No máximo 4 jogos favoritos (posições 1 a 4).
ALTER TABLE "usuario_jogo_favorito"
  ADD CONSTRAINT "usuario_jogo_favorito_posicao_check" CHECK ("posicao" BETWEEN 1 AND 4);

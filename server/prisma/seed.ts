/**
 * Seed do banco: APAGA TODOS os dados (inclusive contas reais) e insere os
 * dados de exemplo (seed-data.ts) numa ÚNICA transação — rodar de novo sempre
 * deixa o banco no mesmo estado. Recusa-se a rodar com NODE_ENV=production
 * (a menos que ALLOW_SEED=true). O `npm run setup` só o chama em banco vazio.
 *
 *   npm run db:seed        (ou: npx tsx prisma/seed.ts, com o banco no ar)
 *
 * Todas as contas usam a senha "123456". Conta demo: demo@gamedex.com / alexjoga.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { config as loadEnv } from 'dotenv';

import { PrismaClient } from '../src/generated/prisma/client';
import { buildSeedData, SEED_PASSWORD, steamBanner, steamCover, type SeedData } from './seed-data';

const BCRYPT_COST = 10;

/** Todas as tabelas (TRUNCATE ... RESTART IDENTITY zera também os SERIAL). */
const TABLES = [
  'interacao_resenha',
  'registro_tag',
  'registro_diario',
  'lista_salva',
  'lista_jogo',
  'lista',
  'lista_desejo',
  'usuario_jogo_favorito',
  'seguidor',
  'jogo_genero',
  'jogo_plataforma',
  'jogo',
  'genero',
  'plataforma',
  'tag',
  'usuario',
];

const pick = <K, V>(map: Map<K, V>, key: K, what: string): V => {
  const value = map.get(key);
  if (value === undefined) throw new Error(`Seed inconsistente: ${what} "${String(key)}" não existe.`);
  return value;
};

/** Chave da conta demo (alexjoga) nos dados de exemplo. */
const DEMO_KEY = 'u1';

/**
 * Outros usuários (exceto o dono do registro) que comentam nos registros, com
 * a conta demo por último. Para CURTIDAS a demo é excluída (ver `likers`).
 */
function otherUsers(data: SeedData, ownerKey: string): string[] {
  const others = data.users.map((u) => u.key).filter((key) => key !== ownerKey);
  const demo = others.filter((key) => key === DEMO_KEY);
  return [...others.filter((key) => key !== DEMO_KEY), ...demo];
}

/**
 * Quem curte cada registro no seed: os outros usuários, MENOS a conta demo —
 * ela começa sem curtidas, como nos mocks (likedEntryIds = { u1: [] }).
 * O contador do mock que passa do número de curtidores vira `curtidas_base`.
 */
function seededLikes(data: SeedData, entry: SeedData['entries'][number]) {
  const likers = otherUsers(data, entry.userKey).filter((key) => key !== DEMO_KEY);
  const real = likers.slice(0, Math.min(entry.likesCount, likers.length));
  return { likerKeys: real, baseline: Math.max(0, entry.likesCount - real.length) };
}

export async function seedDatabase(prisma: PrismaClient, now: Date = new Date()) {
  const data = buildSeedData(now);
  const minutesAfter = (date: Date, minutes: number) =>
    new Date(Math.min(now.getTime(), date.getTime() + minutes * 60 * 1000));

  // bcrypt fora da transação (é a parte lenta).
  const hashes = await Promise.all(data.users.map(() => bcrypt.hash(SEED_PASSWORD, BCRYPT_COST)));

  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(
        `TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`,
      );

      // ---- Catálogo ----
      const plataformas = await tx.plataforma.createManyAndReturn({
        data: data.platforms.map((p) => ({ nome: p.name, fabricante: p.manufacturer })),
      });
      const platformId = new Map(plataformas.map((p) => [p.nome, p.id]));

      const genreNames = [...new Set(data.games.flatMap((g) => g.genres))];
      const generos = await tx.genero.createManyAndReturn({
        data: genreNames.map((nome) => ({ nome })),
      });
      const genreId = new Map(generos.map((g) => [g.nome, g.id]));

      const tags = await tx.tag.createManyAndReturn({ data: data.tags.map((nome) => ({ nome })) });
      const tagId = new Map(tags.map((t) => [t.nome, t.id]));

      const jogos = await tx.jogo.createManyAndReturn({
        data: data.games.map((g) => ({
          apiExternaId: String(g.steamAppId),
          titulo: g.title,
          sinopse: g.synopsis,
          anoLancamento: g.releaseYear,
          desenvolvedora: g.developer,
          publicadora: g.publisher,
          capaUrl: steamCover(g.steamAppId),
          bannerUrl: steamBanner(g.steamAppId),
          notaMediaGeral: g.averageRating,
          totalAvaliacoes: g.ratingsCount,
          registrosSemana: g.weeklyLogs,
        })),
      });
      const byExternalId = new Map(jogos.map((j) => [j.apiExternaId, j.id]));
      const gameId = new Map(
        data.games.map((g) => [g.key, pick(byExternalId, String(g.steamAppId), 'jogo')]),
      );

      await tx.jogoPlataforma.createMany({
        data: data.games.flatMap((g) =>
          g.platforms.map((p, index) => ({
            idJogo: pick(gameId, g.key, 'jogo'),
            idPlataforma: pick(platformId, p, 'plataforma'),
            ordem: index + 1,
          })),
        ),
      });
      await tx.jogoGenero.createMany({
        data: data.games.flatMap((g) =>
          g.genres.map((name, index) => ({
            idJogo: pick(gameId, g.key, 'jogo'),
            idGenero: pick(genreId, name, 'gênero'),
            ordem: index + 1,
          })),
        ),
      });

      // ---- Usuários, seguidores e favoritos ----
      const usuarios = await tx.usuario.createManyAndReturn({
        data: data.users.map((u, index) => ({
          nomeCompleto: u.name,
          username: u.username,
          email: u.email,
          senhaHash: hashes[index]!,
          bio: u.bio,
          dataCriacao: new Date(now.getTime() - (400 + index * 10) * 24 * 60 * 60 * 1000),
        })),
      });
      const byUsername = new Map(usuarios.map((u) => [u.username, u.id]));
      const userId = new Map(data.users.map((u) => [u.key, pick(byUsername, u.username, 'usuário')]));

      await tx.seguidor.createMany({
        data: data.users.flatMap((u) =>
          u.followingKeys.map((followedKey, index) => ({
            idSeguidor: pick(userId, u.key, 'usuário'),
            idSeguido: pick(userId, followedKey, 'usuário'),
            dataSeguimento: new Date(now.getTime() - (90 - index) * 24 * 60 * 60 * 1000),
          })),
        ),
      });
      await tx.usuarioJogoFavorito.createMany({
        data: data.users.flatMap((u) =>
          u.favoriteGameKeys.map((gameKey, index) => ({
            idUsuario: pick(userId, u.key, 'usuário'),
            idJogo: pick(gameId, gameKey, 'jogo'),
            posicao: index + 1,
          })),
        ),
      });

      // ---- Diário ----
      const registros = await tx.registroDiario.createManyAndReturn({
        data: data.entries.map((e) => ({
          idUsuario: pick(userId, e.userKey, 'usuário'),
          idJogo: pick(gameId, e.gameKey, 'jogo'),
          idPlataformaJogada: pick(platformId, e.platform, 'plataforma'),
          status: e.status,
          nota: e.rating,
          resenha: e.review,
          contemSpoilers: e.containsSpoilers,
          dataInicio: e.startedAt,
          dataConclusao: e.finishedAt,
          horasJogadas: e.hoursPlayed,
          compartilhadoFeed: e.sharedToFeed,
          dataRegistro: e.createdAt,
          dataAtualizacao: e.updatedAt,
          curtidasBase: seededLikes(data, e).baseline,
        })),
      });
      const byPair = new Map(registros.map((r) => [`${r.idUsuario}:${r.idJogo}`, r.id]));
      const entryId = new Map(
        data.entries.map((e) => [
          e.key,
          pick(byPair, `${pick(userId, e.userKey, 'usuário')}:${pick(gameId, e.gameKey, 'jogo')}`, 'registro'),
        ]),
      );

      await tx.registroTag.createMany({
        data: data.entryTags.map((t) => ({
          idRegistro: pick(entryId, t.entryKey, 'registro'),
          idTag: pick(tagId, t.tag, 'tag'),
        })),
      });

      // Curtidas e comentários REAIS a partir dos contadores dos mocks
      // (curtidas além do número de usuários ficam em curtidas_base).
      const interacoes = data.entries.flatMap((e) => {
        const registro = pick(entryId, e.key, 'registro');
        const others = otherUsers(data, e.userKey);
        const likes = seededLikes(data, e).likerKeys.map((key, index) => ({
          idRegistro: registro,
          idUsuario: pick(userId, key, 'usuário'),
          tipo: 'curtida',
          textoComentario: null,
          dataInteracao: minutesAfter(e.updatedAt, 3 + index * 4),
        }));
        const comments = Array.from({ length: e.commentsCount }, (_, index) => ({
          idRegistro: registro,
          idUsuario: pick(userId, others[index % others.length]!, 'usuário'),
          tipo: 'comentario',
          textoComentario: data.commentTexts[index % data.commentTexts.length]!,
          dataInteracao: minutesAfter(e.updatedAt, 5 + index * 6),
        }));
        return [...likes, ...comments];
      });
      await tx.interacaoResenha.createMany({ data: interacoes });

      // ---- Listas ----
      const listId = new Map<string, number>();
      for (const l of data.lists) {
        const lista = await tx.lista.create({
          data: {
            idUsuario: pick(userId, l.ownerKey, 'usuário'),
            titulo: l.title,
            descricao: l.description,
            publica: l.isPublic,
            dataCriacao: l.createdAt,
            dataAtualizacao: l.updatedAt,
            jogos: {
              create: l.gameKeys.map((key, index) => ({
                idJogo: pick(gameId, key, 'jogo'),
                ordem: index + 1,
              })),
            },
          },
          select: { id: true },
        });
        listId.set(l.key, lista.id);
      }

      await tx.listaSalva.createMany({
        data: data.savedLists.map((s) => ({
          idUsuario: pick(userId, s.userKey, 'usuário'),
          idLista: pick(listId, s.listKey, 'lista'),
          dataSalvamento: s.savedAt,
        })),
      });

      // ---- Lista de desejos ----
      await tx.listaDesejo.createMany({
        data: data.wishlist.map((w) => ({
          idUsuario: pick(userId, w.userKey, 'usuário'),
          idJogo: pick(gameId, w.gameKey, 'jogo'),
          dataAdicao: w.addedAt,
        })),
      });
      const lastChange = new Map<string, Date>();
      for (const w of data.wishlist) {
        const current = lastChange.get(w.userKey);
        if (!current || w.addedAt > current) lastChange.set(w.userKey, w.addedAt);
      }
      for (const [key, date] of lastChange) {
        await tx.usuario.update({
          where: { id: pick(userId, key, 'usuário') },
          data: { listaDesejoAtualizadaEm: date },
        });
      }

      return {
        usuarios: usuarios.length,
        jogos: jogos.length,
        registros: registros.length,
        interacoes: interacoes.length,
        listas: listId.size,
      };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

// ---------------------------------------------------------------------------
// Execução direta: `tsx prisma/seed.ts`
// ---------------------------------------------------------------------------

const isMain =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  loadEnv({ path: path.join(root, '.env'), quiet: true });
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'true') {
    console.error(
      '[seed] Recusado: NODE_ENV=production. O seed apaga TODOS os dados (defina ALLOW_SEED=true para forçar).',
    );
    process.exit(1);
  }
  const connectionString =
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:54329/gamedex';

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const summary = await seedDatabase(prisma);
    console.log(
      `[seed] OK: ${summary.usuarios} usuários, ${summary.jogos} jogos, ${summary.registros} registros, ` +
        `${summary.interacoes} curtidas/comentários, ${summary.listas} listas.`,
    );
    console.log('[seed] Conta demo: demo@gamedex.com (ou alexjoga) / senha 123456');
  } catch (error) {
    console.error('[seed] Falhou:', error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

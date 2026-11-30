# GameDex API (back-end)

API REST do **GameDex**, o "Letterboxd dos games". Ela guarda os dados do app (usuários, catálogo de jogos, diário, curtidas, listas, lista de desejos) num banco **PostgreSQL** e aplica as regras de negócio que antes ficavam só no `GameDexContext.tsx` do app.

| Camada | Tecnologia |
| --- | --- |
| Servidor HTTP | Node.js + **Express 5** (TypeScript, ESM, executado com `tsx`) |
| Banco de dados | **PostgreSQL 18**: embutido via `embedded-postgres` ou externo (Supabase, Docker...) |
| ORM / migrations | **Prisma 7** (`prisma-client` + driver adapter `@prisma/adapter-pg`) |
| Autenticação | **JWT** (HS256) + senhas com **bcrypt** (`bcryptjs`, custo 10) |
| Validação | **Zod 4** (corpo, parâmetros e query de todas as rotas) |
| Testes | **Vitest** + **Supertest** (integração contra um banco de teste real) |

---

## Requisitos

- **Node.js 20.19+** (testado com o Node 24) e npm.
- **Nada mais.** Não precisa instalar PostgreSQL nem Docker: na primeira execução o pacote `embedded-postgres` usa os binários oficiais do PostgreSQL, baixados pelo npm, e cria o banco em `server/.pgdata`.

## Como rodar (3 comandos)

```bash
cd server
npm install        # instala as dependências e gera o Prisma Client
npm run setup      # cria o .env, o banco, as tabelas e os dados de exemplo
npm run dev        # sobe o PostgreSQL embutido + a API em http://localhost:3333
```

Saída esperada do `npm run dev`:

```
[db] Iniciando o PostgreSQL embutido na porta 54329...
[api] GameDex API rodando na porta 3333
[api]   Local:  http://localhost:3333/api/health
[api]   Rede:   http://192.168.0.10:3333/api   (use no celular)
[api] Conta de demonstração: demo@gamedex.com / 123456
```

Para conferir, abra `http://localhost:3333/api/health` no navegador. A resposta deve ser `{"status":"ok"}`.

**Conta de demonstração:** `demo@gamedex.com` (ou o usuário `alexjoga`), senha `123456`. As outras contas de exemplo (`marina.gg`, `rafa_lima`, `bia.souza`, `pedroalves`, `carlamendes`) usam a mesma senha.

Para parar, use **Ctrl+C**. A API e o PostgreSQL embutido são encerrados juntos, e os dados continuam salvos em `server/.pgdata`.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run setup` | Cria o `.env` (com um `JWT_SECRET` aleatório), gera o Prisma Client, cria o banco, aplica as migrations e roda o seed **só se o banco estiver vazio** (sem usuários). Pode ser executado de novo sem problemas: mantém os dados existentes (para recriar os dados de exemplo, use `npm run setup -- --seed` ou `npm run db:seed`). Se o `.env` ainda tiver o `JWT_SECRET` de exemplo, troca por um aleatório. |
| `npm run dev` | API em modo desenvolvimento, reiniciando quando o código muda (`tsx watch`). Sobe o banco embutido sozinho. |
| `npm start` | API sem *watch* (para apresentação ou produção). |
| `npm test` | Testes de integração. Sobe o banco se for preciso, usa um banco **separado** (`gamedex_test`) e não mexe nos seus dados. |
| `npm run typecheck` | Verificação de tipos do TypeScript (`tsc --noEmit`). |
| `npm run smoke` | Teste de fumaça ponta a ponta: usa o **próprio cliente HTTP do app** (`src/services/http.ts` + `gamedexApi.ts`) contra a API rodando e percorre os fluxos das telas (36 passos). Precisa da API no ar (`npm run dev` em outro terminal) e do `npm install` na raiz do repositório. Cria um usuário `smoke_<código>`; use `npm run db:seed` depois para limpar. Outra URL: `SMOKE_API_URL=http://.../api npm run smoke`. |
| `npm run db:seed` | **Apaga todos os dados, inclusive as contas cadastradas**, e insere de novo os dados de exemplo. Recusa-se a rodar com `NODE_ENV=production` (a menos que `ALLOW_SEED=true`). |
| `npm run db:reset` | Recria o banco do zero: apaga o schema, reaplica as migrations e roda o seed. Não roda com `NODE_ENV=production`. |
| `npm run db:migrate` | `prisma migrate dev`: cria uma nova migration depois de alterar o `schema.prisma`. |
| `npm run db:deploy` | `prisma migrate deploy`: aplica as migrations pendentes. |
| `npm run db:studio` | Abre o Prisma Studio para navegar pelas tabelas. |
| `npm run db:start` | Sobe só o PostgreSQL embutido até o Ctrl+C, para conectar com DBeaver/pgAdmin em `localhost:54329`, usuário e senha `postgres`. |
| `npm run db:stop` | Para um PostgreSQL embutido que tenha ficado rodando, por exemplo depois de o terminal ser fechado à força. |

## Variáveis de ambiente (`.env`)

O `npm run setup` copia o `.env.example` para `.env`. Não suba o `.env` para o Git: ele já está no `.gitignore`.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `production` ou `test`. |
| `PORT` | `3333` | Porta HTTP da API. |
| `EMBEDDED_DB` | `true` | `true` sobe o PostgreSQL embutido; `false` usa um PostgreSQL externo. |
| `DB_PORT` | `54329` | Porta do PostgreSQL embutido. Deve ser a mesma da `DATABASE_URL`. |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:54329/gamedex` | Conexão com o banco. |
| `TEST_DATABASE_URL` | mesma URL com o banco `gamedex_test` | Banco usado pelo `npm test` (opcional). |
| `JWT_SECRET` | gerado pelo setup | Segredo de assinatura dos tokens. A API recusa o valor de exemplo do `.env.example` em qualquer ambiente (ele é público). |
| `JWT_EXPIRES_IN` | `7d` | Validade do token (formato `7d`, `12h`...). |
| `CORS_ORIGIN` | `*` | Origens liberadas no CORS (`*` ou lista separada por vírgulas). |

### Usando um PostgreSQL externo (ex.: Supabase)

1. No `.env`, coloque `EMBEDDED_DB=false` e a `DATABASE_URL` do provedor, por exemplo `postgresql://postgres.<ref>:<senha>@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`. Use a conexão direta ou o *session pooler* (porta 5432), porque as migrations não funcionam pelo *transaction pooler*.
2. Rode `npm run setup` e depois `npm run dev`, exatamente como antes.

## Como o app encontra a API

O app (Expo) monta a URL base em `src/services/config.ts`, nesta ordem:

1. `EXPO_PUBLIC_API_URL`, se estiver definida (ex.: `EXPO_PUBLIC_API_URL=http://192.168.0.10:3333/api npx expo start`).
2. O IP do computador na rede, lido do Expo (`hostUri` "192.168.0.10:8081" vira `http://192.168.0.10:3333/api`). É isso que faz o **celular com Expo Go** achar a API sem configuração extra.
3. No emulador Android, `http://10.0.2.2:3333/api`: quando não há `hostUri` ou quando o Metro está em `localhost` (`npx expo start --localhost`), porque no Android `localhost` é o próprio aparelho e o Expo só faz `adb reverse` da porta do Metro (8081). Num Android **físico** via USB em modo `--localhost`, rode `adb reverse tcp:3333 tcp:3333` ou defina `EXPO_PUBLIC_API_URL`.
4. Por último, `http://localhost:3333/api` (simulador iOS ou navegador).

Checklist quando o celular não conecta:

- Celular e computador precisam estar **na mesma rede Wi-Fi**.
- A API escuta em `0.0.0.0:3333`, ou seja, em todas as interfaces. Teste no navegador **do celular** o endereço "Rede" que o `npm run dev` mostra, por exemplo `http://192.168.0.10:3333/api/health`.
- **Firewall do Windows:** na primeira execução o Windows pergunta se o Node.js pode se comunicar em redes. Marque **Redes privadas** e permita. Se a pergunta não apareceu, rode uma vez num PowerShell **como administrador**:
  ```powershell
  New-NetFirewallRule -DisplayName "GameDex API 3333" -Direction Inbound -Protocol TCP -LocalPort 3333 -Action Allow -Profile Private
  ```
  Confira também se a rede Wi-Fi está marcada como **privada** em Configurações > Rede e Internet.
- Redes de faculdade ou empresa às vezes bloqueiam a comunicação entre aparelhos. Nesse caso, use o roteador do celular ou rode o app no emulador.

---

## Arquitetura

```
server/
├── prisma/
│   ├── schema.prisma           # modelo de dados (tabelas/colunas do DER via @@map/@map)
│   ├── migrations/             # SQL versionado (inclui CHECKs e o índice único parcial)
│   ├── seed.ts                 # APAGA e popula o banco (transação única; recusa produção)
│   └── seed-data.ts            # dados de exemplo (portados dos mocks do app)
├── scripts/                    # setup, with-db, reset, db (PostgreSQL embutido)
├── src/
│   ├── server.ts               # sobe o banco embutido + app.listen(0.0.0.0:3333)
│   ├── app.ts                  # createApp(): middlewares, rotas /api, 404, erros
│   ├── config/                 # env.ts (variáveis validadas com Zod), paths.ts
│   ├── domain/                 # constantes, mensagens, nota, ids, tipos JSON da API
│   ├── lib/                    # prisma, jwt, password, http-error, embedded-db
│   ├── middlewares/            # auth (JWT), validate (Zod), error-handler, rate-limit
│   └── modules/
│       ├── auth/   me/   users/   games/   diary/   lists/
│       │   ├── *.routes.ts      # rotas + validação
│       │   ├── *.controller.ts  # só HTTP (lê a requisição e responde)
│       │   ├── *.service.ts     # regras de negócio e transações
│       │   ├── *.schemas.ts     # formatos de entrada (Zod)
│       │   └── *.mapper.ts      # linha do banco → JSON do app
└── tests/                      # Vitest + Supertest (66 testes de integração)
```

**Fluxo de uma requisição:** `rota → validate (Zod) → requireAuth (JWT) → controller → service → Prisma → PostgreSQL`. O *mapper* converte o resultado do banco (colunas em português, ids inteiros) para o formato que o app já usa (`src/types/index.ts`: campos em inglês, ids como string, datas ISO 8601).

### Banco de dados

As tabelas seguem o **DER** do projeto: `usuario`, `seguidor`, `jogo`, `plataforma`, `genero`, `tag`, `jogo_plataforma`, `jogo_genero`, `registro_diario`, `registro_tag`, `interacao_resenha`, `lista` e `lista_jogo`. Os ids são `SERIAL` e as colunas usam snake_case em português. Foram acrescentadas algumas **extensões**, exigidas por funcionalidades que o app já tinha:

- `lista_desejo` (lista "Quero jogar"), `lista_salva` (aba "Salvas") e `usuario_jogo_favorito` (até 4 favoritos, em ordem).
- A coluna `registro_diario.favorito` do DER foi **substituída** pela tabela `usuario_jogo_favorito`. No app, o favorito não precisa estar no diário e a ordem importa.
- Colunas novas: `registro_diario.data_inicio`, `horas_jogadas`, `compartilhado_feed` e `data_atualizacao`; `registro_diario.curtidas_base`; `jogo.publicadora`, `total_avaliacoes` e `registros_semana`; `jogo_genero.ordem` e `jogo_plataforma.ordem` (ordem do catálogo; a primeira plataforma é a sugerida ao registrar); `lista.data_atualizacao`; `usuario.lista_desejo_atualizada_em`.

Regras garantidas pelo próprio banco (restrições `CHECK` escritas à mão na migration):

- status do diário dentro dos 4 valores permitidos;
- nota de 0,5 a 5, de meia em meia, e "Quero jogar" sempre sem nota;
- ninguém segue a si mesmo;
- favoritos nas posições 1 a 4;
- comentário sempre com texto;
- `UNIQUE (id_usuario, id_jogo)` garante um registro por jogo por usuário;
- índice único **parcial** em `interacao_resenha (id_registro, id_usuario) WHERE tipo = 'curtida'` garante uma curtida por pessoa.

**Estatísticas dos jogos:** `nota_media_geral`, `total_avaliacoes` e `registros_semana` funcionam como a linha de base do catálogo externo. A API soma a isso a atividade real do GameDex:

- `averageRating` = (média_base × total_base + soma das notas do GameDex) ÷ (total_base + quantidade de notas do GameDex)
- `weeklyLogs` = `registros_semana` + registros alterados nos últimos 7 dias

**Curtidas dos registros de exemplo:** os contadores dos mocks (24, 102...) passam do número de contas do seed. O seed cria curtidas reais dos outros usuários (a conta demo começa **sem** curtidas, como nos mocks) e guarda o restante em `registro_diario.curtidas_base`. A API devolve `likesCount` = `curtidas_base` + curtidas reais de outras pessoas (a de quem pede é somada pelo app).

### Segurança

- Senhas guardadas só como hash bcrypt. O `senha_hash` nunca sai da API, e o e-mail aparece apenas para o próprio usuário.
- JWT HS256 com expiração. Todas as rotas, menos `/api/health` e `/api/auth/*`, exigem `Authorization: Bearer <token>`.
- Toda rota de dono confere quem é o dono (sem IDOR): editar ou remover registro ou lista de outra pessoa devolve 403, e listas ou registros privados alheios devolvem 404.
- Datas do diário fora de 1970 até o ano seguinte ao atual são recusadas com 400 "Data inválida." (evita datas que o JS aceita mas o PostgreSQL não armazena).
- O `npm run setup` não apaga dados de um banco já populado, e o seed recusa `NODE_ENV=production`.
- Toda entrada é validada com Zod. O corpo JSON é limitado a 100 kB, e as rotas `/api/auth` têm limite de tentativas por IP (50 a cada 10 min).
- Cabeçalhos de segurança básicos e CORS configurável. Os erros nunca expõem *stack trace*.

## Endpoints

Base: `http://<host>:3333/api`. Todas as respostas são JSON. Erros seguem sempre o formato:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "A resenha pode ter no máximo 2.000 caracteres." } }
```

Códigos de erro: `VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404 (também para ids malformados), `CONFLICT` 409, `PAYLOAD_TOO_LARGE` 413, `TOO_MANY_REQUESTS` 429, `INTERNAL` 500. As mensagens estão em português, prontas para um `Alert`.

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/health` | Status da API (sem token) |
| POST | `/auth/register` | Cria a conta `{name, username, email, password}` e devolve 201 `{token, user}` |
| POST | `/auth/login` | Entra com `{identifier, password}`, onde o identificador é e-mail ou usuário. Devolve `{token, user}` |
| POST | `/auth/social` | Login social **simulado** `{provider: 'google' \| 'apple'}`; entra na conta demo |
| POST | `/auth/forgot-password` | "Esqueci a senha" **simulado** `{identifier}`; devolve `{email}` mascarado |
| GET | `/me` | Usuário logado |
| PATCH | `/me` | Edita o perfil `{name?, bio?, avatarUrl?}` |
| PUT | `/me/favorites` | Define até 4 favoritos `{gameIds}` |
| GET | `/me/wishlist` | Lista de desejos `{items, updatedAt}` |
| PUT | `/me/wishlist/:gameId` | Adiciona à lista de desejos (idempotente) |
| DELETE | `/me/wishlist/:gameId` | Remove da lista de desejos e apaga o registro "Quero jogar", se houver. Devolve `{wishlist, removedEntryId}` |
| GET | `/me/saved-lists` | Ids das listas salvas |
| PUT / DELETE | `/me/saved-lists/:listId` | Salva ou remove uma lista de outra pessoa |
| GET | `/me/liked-entries` | Ids dos registros curtidos |
| GET | `/users?q=` | Usuários (busca por nome ou @usuário, sem acento) |
| GET | `/users/:id` | Perfil público |
| PUT / DELETE | `/users/:id/follow` | Segue ou deixa de seguir |
| GET | `/games?q=&genre=` | Catálogo (busca por título, estúdio, publicadora ou gênero) |
| GET | `/games/:id` | Detalhes do jogo |
| GET | `/diary-entries?gameId=&userId=` | Registros visíveis (compartilhados + os próprios), dos mais recentes aos mais antigos |
| POST | `/diary-entries` | Registra um jogo: cria (201) ou atualiza (200) o registro do jogo. Devolve `{entry, wishlist}` |
| PATCH | `/diary-entries/:id` | Edita o registro (só o dono). Devolve `{entry, wishlist}` |
| DELETE | `/diary-entries/:id` | Remove o registro (só o dono), 204 |
| PUT / DELETE | `/diary-entries/:id/like` | Curte ou descurte. Devolve `{liked, likesCount}` |
| GET / POST | `/diary-entries/:id/comments` | Lista ou cria comentários `{text}` |
| GET | `/lists?q=` | Listas públicas + as próprias |
| GET | `/lists/:id` | Detalhes da lista |
| POST | `/lists` | Cria a lista `{title, description?, gameIds?, isPublic?}`, 201 |
| PATCH | `/lists/:id` | Edita título, descrição ou visibilidade (só o dono) |
| DELETE | `/lists/:id` | Remove a lista (só o dono), 204 |
| PUT / DELETE | `/lists/:id/games/:gameId` | Adiciona (no final) ou remove um jogo da lista |

### Regras de sincronização Diário ↔ Lista de desejos

1. Registrar um jogo como "Quero jogar", ou mudar o status para "Quero jogar", coloca o jogo na lista de desejos.
2. Registrar como Jogando, Concluído ou Abandonado, ou mudar o status para um deles, tira o jogo da lista de desejos. Editar outros campos sem mudar o status não mexe na lista.
3. Tirar um jogo da lista de desejos apaga o registro "Quero jogar" dele.
4. Adicionar à lista de desejos um jogo já concluído é permitido (ex.: para rejogar).

As regras 1 e 2 rodam na **mesma transação** que salva o registro.

## Limitações conhecidas

- Login social e recuperação de senha são **simulados**: não há OAuth real nem envio de e-mail.
- O catálogo de jogos vem do seed (15 jogos) e ainda não é importado de uma API externa (IGDB/RAWG).
- O limitador de tentativas guarda os dados em memória, então só vale para uma única instância da API.
- Comentários e tags já existem no banco e na API, mas o app ainda mostra apenas o contador de comentários.

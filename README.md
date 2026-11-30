# GameDex

Diário social e catalogador de jogos de videogame (no estilo Letterboxd), feito em **React Native + Expo + TypeScript** como projeto acadêmico.

Registre o que você está jogando, avalie de 0,5 a 5 estrelas, escreva resenhas, monte listas e acompanhe a atividade dos amigos.

O projeto tem duas partes:

| Parte | Pasta | Tecnologia |
| --- | --- | --- |
| **App** (front-end) | raiz do repositório | React Native 0.88 + Expo SDK 58 + TypeScript, Axios, Expo SecureStore |
| **API** (back-end) | [`server/`](server/README.md) | Node.js + Express 5, Prisma 7, PostgreSQL 18, JWT + bcrypt |

Os dados (usuários, diário, curtidas, listas, lista de desejos...) ficam **persistidos num banco PostgreSQL** e são acessados pelo app através da API REST. O app não guarda dados de exemplo: tudo vem do servidor.

## Como rodar

Pré-requisitos: [Node.js LTS](https://nodejs.org) (testado com o 24) e o app **Expo Go** atualizado no celular (ou um emulador Android/iOS). **Não é preciso instalar PostgreSQL nem Docker**: a API sobe um PostgreSQL embutido (pacote `embedded-postgres`).

### 1. Back-end (API) — em um terminal

```bash
cd server
npm install        # dependências + Prisma Client
npm run setup      # cria o .env, o banco, as tabelas e os dados de exemplo (só na 1ª vez)
npm run dev        # sobe o PostgreSQL embutido + a API em http://localhost:3333
```

Confira em `http://localhost:3333/api/health` (resposta `{"status":"ok"}`). O `npm run dev` também mostra o endereço da API na rede local (ex.: `http://192.168.0.10:3333/api`). Detalhes, scripts e endpoints estão no [README da API](server/README.md).

### 2. App — em outro terminal, na raiz do repositório

```bash
npm install
npx expo start           # escaneie o QR code com o Expo Go
```

O celular e o computador precisam estar **na mesma rede Wi-Fi**, e a API precisa estar rodando antes de abrir o app.

### Como o app encontra a API

A URL base é resolvida em `src/services/config.ts`, nesta ordem:

1. A variável **`EXPO_PUBLIC_API_URL`**, se definida (copie o [`.env.example`](.env.example) para `.env` e preencha, ou rode `EXPO_PUBLIC_API_URL=http://192.168.0.10:3333/api npx expo start`). Use quando a API estiver publicada em outro lugar ou quando a detecção automática não funcionar (ex.: `npx expo start --tunnel`).
2. O **IP do computador que roda o Metro**, lido do Expo (`hostUri` `192.168.0.10:8081` → `http://192.168.0.10:3333/api`). É o caso comum com o Expo Go: funciona sem configurar nada.
3. No emulador Android, `http://10.0.2.2:3333/api` (também quando o Metro roda em `localhost`, com `npx expo start --localhost`; num Android físico via USB nesse modo, rode `adb reverse tcp:3333 tcp:3333` ou defina `EXPO_PUBLIC_API_URL`).
4. Por último, `http://localhost:3333/api` (simulador iOS / navegador).

Se o celular não conectar ("Não foi possível conectar ao servidor..."): abra no navegador **do celular** o endereço "Rede" mostrado pelo `npm run dev` + `/health`, libere a porta 3333 no Firewall do Windows (rede privada) e confira se a rede Wi-Fi não bloqueia a comunicação entre aparelhos. O passo a passo está no [README da API](server/README.md#como-o-app-encontra-a-api).

### Verificações úteis

```bash
npm run typecheck              # TypeScript do app (tsc --noEmit)
npx expo-doctor                # saúde do projeto Expo

cd server
npm run typecheck              # TypeScript da API
npm test                       # 66 testes de integração (banco gamedex_test separado)
npm run smoke                  # com a API no ar: percorre os fluxos do app usando o cliente HTTP do próprio app
```

### Conta de demonstração

| Campo | Valor |
| --- | --- |
| E-mail ou usuário | `demo@gamedex.com` ou `alexjoga` |
| Senha | `123456` |

As outras contas de exemplo (`marina.gg`, `rafa_lima`, `bia.souza`, `pedroalves`, `carlamendes`) usam a mesma senha. Os botões "Continuar com Google/Apple" **simulam** o login social no servidor e entram com a conta de demonstração. Contas criadas na aba **Criar Conta** ficam salvas no banco. Para voltar aos dados de exemplo: `cd server && npm run db:seed`.

## Arquitetura

```
App.tsx                  Carrega a fonte Inter e monta os providers
metro.config.js          Config padrão do Expo + ignora a pasta server/
src/
├── theme/               Tokens extraídos do Figma (cores, espaçamentos, tipografia)
├── types/               Tipos de domínio = formato JSON da API (Game, User, DiaryEntry...)
├── data/demoAccount.ts  Credenciais da conta demo (pré-preenchem o login em desenvolvimento)
├── services/            Camada HTTP
│   ├── config.ts        URL da API (EXPO_PUBLIC_API_URL ou IP do Metro)
│   ├── session.ts       Token JWT no Expo SecureStore
│   ├── http.ts          Axios: token, timeout de 15 s, erros em português, aviso de 401
│   ├── gamedexApi.ts    Uma função tipada por endpoint (sem dependências de Expo)
│   └── index.ts         Instâncias usadas pelo app
├── context/
│   └── GameDexContext.tsx   Estado global (Context API + reducer puro) — cliente da API
├── routes/
│   ├── index.tsx        Stack raiz + Bottom Tabs (fluxo de autenticação)
│   ├── types.ts         Tipagem de todas as rotas e parâmetros
│   └── navigationTheme.ts
├── components/          Componentes reutilizáveis do protótipo (botões, campos,
│                        cards, estrelas, barra inferior...)
├── screens/             Telas
└── utils/               Formatação de notas e datas (pt-BR)

server/                  API REST (ver server/README.md)
├── prisma/              schema.prisma, migrations SQL, seed (dados de exemplo)
├── scripts/             setup, banco embutido, reset, teste de fumaça
├── src/
│   ├── server.ts        Sobe o PostgreSQL embutido + app.listen(0.0.0.0:3333)
│   ├── app.ts           Express: middlewares, rotas /api, 404, erros
│   ├── config/ lib/ middlewares/ domain/
│   └── modules/         auth · me · users · games · diary · lists
│                        (routes → controller → service → Prisma, + schemas Zod e mappers)
└── tests/               Vitest + Supertest
```

### Navegação

```
RootStack (native-stack)
├── Login                    ← quando não autenticado (Entrar / Criar Conta)
├── MainTabs (bottom-tabs)   ← Início · Explorar · [+] · Listas · Perfil
├── GameDetails              ← detalhes do jogo
├── ListDetails              ← detalhes de uma lista
├── LogGame      (modal)     ← "Registrar jogo" (aberto pelo botão +)
├── SelectGame   (modal)     ← escolher jogo
└── ListForm     (modal)     ← criar/editar lista
```

O botão **+** da barra inferior não é uma aba: ele abre o modal "Registrar jogo". Ao abrir o app, enquanto o token salvo é conferido e os dados são carregados, aparece só um indicador de carregamento (sem "piscar" a tela de Login).

### Estado global (`GameDexContext`)

- **Autenticação via API**: entrar com e-mail ou usuário, criar conta, login social simulado, "esqueci minha senha" simulado (mostra o e-mail mascarado). O token JWT fica no **SecureStore** e a sessão é restaurada ao reabrir o app; se a API estiver fora do ar, o Login mostra o motivo e um botão "Tentar novamente" (o token continua salvo). Qualquer resposta 401 encerra a sessão e volta ao Login.
- **Carga inicial**: depois do login, o app busca em paralelo o usuário, pessoas, jogos, registros, listas, lista de desejos, listas salvas e curtidas. No Início, puxar a tela para baixo recarrega tudo (curtidas feitas durante o recarregamento são preservadas).
- **Diário**: um registro por jogo, com status (*Jogando*, *Concluído*, *Abandonado*, *Quero Jogar*), nota (0,5–5), resenha, plataforma, horas jogadas, datas e "Compartilhar no feed".
- **Social**: feed *Seguindo* / *Para você* e curtidas (a curtida é a única ação otimista: o coração muda na hora e volta se a API falhar).
- **Lista de desejos** (exibida como a lista privada "Quero jogar") e **listas personalizadas**, incluindo listas salvas de outras pessoas.
- Todas as ações que alteram dados são assíncronas: validam a entrada no app (resposta imediata), chamam a API e guardam o que o servidor devolveu. Elas retornam `{ ok, data }` ou `{ ok: false, error }`, com a mensagem pronta para um `Alert`; os botões mostram carregamento e não aceitam toque duplo.

**Sincronização entre diário e lista de desejos** (feita no servidor, na mesma transação do registro):

- registrar um jogo como *Quero Jogar* coloca ele na lista de desejos;
- mudar o status para *Jogando*, *Concluído* ou *Abandonado* tira ele de lá;
- remover um jogo da lista de desejos apaga o registro *Quero Jogar* dele.

> O protótipo usa "Concluído" para o status *Zerado*. Para trocar o rótulo, edite `GAME_STATUS_LABELS` em `src/types/index.ts`.

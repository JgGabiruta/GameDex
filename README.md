# GameDex

Diário social e catalogador de jogos de videogame (no estilo Letterboxd), feito em **React Native + Expo + TypeScript** como projeto acadêmico.

Registre o que você está jogando, avalie de 0,5 a 5 estrelas, escreva resenhas, monte listas e acompanhe a atividade dos amigos.

## Como rodar

Pré-requisitos: [Node.js LTS](https://nodejs.org) (testado com o 24) e o app **Expo Go** atualizado no celular (ou um emulador Android/iOS). O projeto usa o **Expo SDK 58** (React Native 0.88).

```bash
npm install
npx expo start           # escaneie o QR code com o Expo Go
```

Verificações úteis:

```bash
npm run typecheck        # TypeScript (tsc --noEmit)
npx expo-doctor          # saúde do projeto Expo
```

### Conta de demonstração

| Campo | Valor |
| --- | --- |
| E-mail ou usuário | `demo@gamedex.com` ou `alexjoga` |
| Senha | `123456` |

Os botões "Continuar com Google/Apple" simulam o login social e entram com a mesma conta. Também é possível criar uma conta nova na aba **Criar Conta** (os dados ficam só em memória).

## Arquitetura

```
App.tsx                  Carrega a fonte Inter e monta os providers
src/
├── theme/               Tokens extraídos do Figma (cores, espaçamentos, tipografia)
├── types/               Tipos de domínio (Game, User, DiaryEntry, GameList...)
├── data/mocks.ts        Dados mockados (jogos reais, usuários e resenhas fictícios)
├── context/
│   └── GameDexContext.tsx   Estado global (Context API + reducer puro)
├── routes/
│   ├── index.tsx        Stack raiz + Bottom Tabs (fluxo de autenticação)
│   ├── types.ts         Tipagem de todas as rotas e parâmetros
│   └── navigationTheme.ts
├── components/          Componentes reutilizáveis do protótipo (botões, campos,
│                        cards, estrelas, barra inferior...)
├── screens/             Telas
└── utils/               Formatação de notas e datas (pt-BR)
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

O botão **+** da barra inferior não é uma aba: ele abre o modal "Registrar jogo".

### Estado global (`GameDexContext`)

- **Autenticação mockada**: entrar com e-mail ou usuário, criar conta, login social simulado, "esqueci minha senha".
- **Diário**: um registro por jogo, com status (*Jogando*, *Concluído*, *Abandonado*, *Quero Jogar*), nota (0,5–5), resenha, plataforma, horas jogadas, datas e "Compartilhar no feed".
- **Social**: feed *Seguindo* / *Para você* e curtidas.
- **Lista de desejos** (exibida como a lista privada "Quero jogar") e **listas personalizadas**, incluindo listas salvas de outras pessoas.
- As ações validam a entrada e devolvem `{ ok, data }` ou `{ ok: false, error }`, com a mensagem pronta para um `Alert`.

**Sincronização entre diário e lista de desejos**:

- registrar um jogo como *Quero Jogar* coloca ele na lista de desejos;
- mudar o status para *Jogando*, *Concluído* ou *Abandonado* tira ele de lá;
- remover um jogo da lista de desejos apaga o registro *Quero Jogar* dele.

> O protótipo usa "Concluído" para o status *Zerado*. Para trocar o rótulo, edite `GAME_STATUS_LABELS` em `src/types/index.ts`.

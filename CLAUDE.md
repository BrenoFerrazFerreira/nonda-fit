# Shape App — Treino, Dieta e Competição do Casal

App web pessoal (2 usuários: eu e minha esposa) para acompanhar treino, dieta, cardio, peso, metas, streaks e competições semanais entre nós dois. Foco inicial: **meu perfil** (usuário 1), já configurado via seed. A esposa entra depois pelo onboarding.

Leia SEMPRE os documentos em `docs/` antes de implementar uma funcionalidade:

- `docs/01-escopo-funcional.md` — telas, módulos e critérios de aceite
- `docs/02-regras-treino.md` — divisão, progressão, deload, fases, cardio
- `docs/03-regras-dieta.md` — macros, cardápios, trocas, calculadora de custos
- `docs/04-gamificacao.md` — checklist, pontuação, streaks, metas, competições, conquistas
- `docs/05-roteiro-prompts.md` — ordem das etapas do projeto

Se uma regra de negócio não estiver nesses documentos, **pergunte antes de inventar**.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS. SPA mobile-first (uso principal no Safari do iPhone), com PWA (manifest + ícone) para "Adicionar à Tela de Início".
- **Backend:** Cloudflare Worker com **Static Assets** (um único deploy serve o front e a API). API com **Hono** em `worker/`, rotas sob `/api/*`.
- **Banco:** **Cloudflare D1** (SQLite), binding `DB`. Migrações SQL em `migrations/` (aplicadas com `wrangler d1 migrations apply`).
- **Auth: login próprio, simples** (sem Cloudflare Access, sem serviço externo). Detalhes em "Login" abaixo.
- **Dev local:** `@cloudflare/vite-plugin` + D1 local. O login funciona igual em dev (defina a senha local com o script).
- **Gráficos:** Recharts. **Datas:** date-fns + date-fns-tz.
- **Testes:** Vitest (regras de negócio puras) e testes de API com `@cloudflare/vitest-pool-workers` quando fizer sentido.
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml` e `deploy.yml`).

Tudo precisa caber no plano **gratuito** da Cloudflare. Não adicionar serviços pagos.

## Comandos

```bash
npm run dev            # vite dev (front + worker + D1 local)
npm run build          # build de produção
npm run typecheck      # tsc --noEmit
npm run lint           # eslint
npm test               # vitest run
npm run db:migrate:local   # wrangler d1 migrations apply shape-db --local
npm run db:migrate:remote  # wrangler d1 migrations apply shape-db --remote
npm run deploy         # build + wrangler deploy (normalmente quem faz é o GitHub Actions)
```

## Estrutura

```
src/                 # React (páginas, componentes, hooks)
  pages/             # Hoje, Treino, Dieta, Progresso, Casal, Guia, Config
  components/
  lib/api.ts         # cliente da API (fetch tipado)
shared/              # tipos e REGRAS DE NEGÓCIO puras (usadas por front e worker)
  rules/             # macros, fases, progressão, pontuação, streak, competição
worker/              # Hono: index.ts, routes/, db/ (queries), auth.ts
migrations/          # SQL do D1 (0001 schema, 0002 catálogo, 0003 usuários)
docs/                # especificação
```

## Login

Só existem os usuários do banco (sem cadastro público). Tabelas em `migrations/0004_login.sql`.

- **Senha:** PBKDF2-SHA256 via `crypto.subtle` (nativo do Workers, sem bibliotecas), salt aleatório de 16 bytes e **100.000 iterações** (máximo aceito pelo Workers). Formato salvo: `pbkdf2-sha256$100000$<salt_b64>$<hash_b64>`. Comparação em tempo constante. Se o login estourar o limite de CPU do plano grátis, reduza as iterações e anote aqui. O formato guarda o número de iterações, então senhas antigas continuam valendo.
- **Definir/resetar senha:** `npm run set-password -- <email> [--local|--remote]`. O script (`scripts/set-password.ts`) pede a senha no terminal sem mostrá-la, gera o hash e roda `wrangler d1 execute shape-db --command "UPDATE usuarios SET senha_hash=... WHERE email=..."`. Nada de senha em arquivo ou no Git.
- **Sessão:** ao logar, gera um token aleatório de 32 bytes e guarda **só o SHA-256 dele** em `sessoes_login`. Cookie `sessao`: `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=7776000` (90 dias). Renovação deslizante: se faltar menos de 30 dias para expirar, estende. Atualiza `ultimo_uso` no máximo 1×/hora (poupa escritas no D1).
- **Rotas:** `POST /api/auth/login` {email, senha}, `POST /api/auth/logout`, `GET /api/me`, `POST /api/auth/trocar-senha` {senha_atual, nova_senha} (mín. 8 caracteres; invalida as outras sessões), `GET /api/auth/sessoes` e `DELETE /api/auth/sessoes/:id` (sair de outros aparelhos).
- **Middleware:** todas as rotas `/api/*`, exceto `/api/auth/login`, exigem sessão válida e retornam 401 sem ela. O front, ao receber 401, vai para `/login`.
- **Força bruta:** 5 falhas seguidas por e-mail OU por IP (`CF-Connecting-IP`) bloqueiam por 15 min (`tentativas_login`). Mensagem de erro sempre genérica ("E-mail ou senha inválidos"). Zera as falhas no sucesso.
- **CSRF:** rotas que alteram dados (POST/PUT/PATCH/DELETE) exigem `Content-Type: application/json` e um `Origin` igual ao do próprio site.
- **Limpeza:** o Cron diário/semanal apaga sessões expiradas e tentativas antigas.
- **Tela `/login`:** e-mail + senha, opção de "mostrar senha", `autocomplete="username"` / `"current-password"` (para o iPhone salvar no Chaves do iCloud), tema do app.

## Convenções

- UI e textos 100% em **português do Brasil**. Nomes de tabelas/colunas em português (como no schema); código TypeScript em inglês, exceto termos de domínio.
- **Fuso horário:** toda lógica de "dia" (checklist, streak, semana de competição, semana do plano) usa `America/Sao_Paulo`. Semana começa na **segunda-feira**. Datas salvas como `YYYY-MM-DD` (dia local) e timestamps em ISO UTC.
- **Regras de negócio ficam em `shared/rules/`**, puras e testadas (Vitest). Nada de regra escondida em componente.
- Toda query filtra por `user_id` (ou `household_id` para dados do casal). Um usuário só edita os próprios dados; só lê dados do parceiro na área "Casal".
- Valores nutricionais e calóricos são **pontos de partida**; o app mostra a meta e permite ajuste (`user_settings.ajuste_kcal`).
- Mobile-first: botões grandes, registro de série em no máximo 2 toques, funciona com uma mão na academia.
- Schema muda **somente** por nova migração (`migrations/000N_descricao.sql`). Nunca editar migração já aplicada.
- Commits pequenos, mensagem em português no imperativo ("Adiciona registro de séries").

## Não fazer

- Não guardar senha em texto puro, não logar senha/token, não colocar token de sessão em URL ou localStorage (só no cookie HttpOnly).
- Não criar tela de cadastro público.
- Não colocar segredos no repositório (`.dev.vars` está no `.gitignore`).
- Não fazer N+1 queries no D1 (o plano grátis limita leituras por dia e queries por invocação). Agregar em SQL.
- Não dar conselho médico na UI; textos de guia trazem o aviso "valores aproximados, ajuste com um profissional".

## Foco atual

Seguir `docs/05-roteiro-prompts.md` na ordem. Antes de codar cada etapa: mostrar o plano, listar arquivos que vão mudar e esperar aprovação.

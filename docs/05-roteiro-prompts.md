# 05 — Roteiro de etapas (prompts para o Claude Code)

Regra geral para TODA etapa: peça **"mostre o plano antes de codar"**, teste no navegador (`npm run dev`), rode `npm test` e faça commit e push. O GitHub Actions publica sozinho quando o código chega na `main`.

Dica: trabalhe em branches (`etapa-2-treino`) e abra PR; o workflow de CI valida antes do merge.

---

### Etapa 0 — Scaffold
> Leia o CLAUDE.md e todos os arquivos de docs/. Crie o projeto com `npm create cloudflare@latest` usando o template React + Vite com Worker (Static Assets + @cloudflare/vite-plugin), em TypeScript. Adicione Tailwind, Hono, date-fns, date-fns-tz, Recharts, Vitest e ESLint. Configure o binding D1 `DB` (nome `shape-db`) e `migrations_dir: "migrations"` conforme `wrangler.reference.jsonc`, `not_found_handling: "single-page-application"` e `run_worker_first: ["/api/*"]`. Crie os scripts do package.json listados no CLAUDE.md. Mantenha os arquivos que já existem em migrations/, docs/ e .github/. Mostre o plano antes.

Depois: `npm run db:migrate:local` e `npm run dev` precisam funcionar.

### Etapa 1 — API base, auth e layout
> Implemente o login próprio descrito na seção "Login" do CLAUDE.md: `worker/auth.ts` (PBKDF2 com crypto.subtle, sessões com token hasheado, cookie HttpOnly, bloqueio por força bruta, checagem de Origin), as rotas de /api/auth, o middleware que exige sessão em /api/*, o script `scripts/set-password.ts` com o comando `npm run set-password`, e a tela /login. Escreva testes para hash/verificação de senha, expiração e renovação de sessão e bloqueio após 5 falhas. Depois implemente as rotas GET /api/me e GET /api/hoje (semana do plano, fase atual, template do dia e metas de macros com ajuste_kcal). No front: layout mobile com navegação inferior (Hoje, Treino, Dieta, Progresso, Casal) e a tela Hoje mostrando esses dados. Coloque a lógica de semana/fase em shared/rules/plan.ts com testes.

### Etapa 2 — Treino (o mais importante)
> Implemente a sessão de treino do docs/01 §2.1: lista de exercícios, séries pré-preenchidas com a última sessão, registro com 1 toque, timer de descanso, ajuste de séries na readaptação e no deload, e a sugestão de dupla progressão (shared/rules/progression.ts com testes dos 4 casos do docs/02 §2). Detecte PRs ao finalizar.

**Use por 1 semana de verdade antes de seguir.** Anote o que incomoda na academia e peça os ajustes.

### Etapa 3 — Calendário, fases e editor do programa
> Implemente o calendário (docs/01 §2.2), o editor de templates e da semana-padrão com o validador de volume (§2.3), o histórico por exercício com gráfico de 1RM estimado (§2.4) e o registro de cardio (§2.5).

### Etapa 4 — Checklist, pontuação e streak
> Implemente o docs/04 §1 e §2: checklist do dia com itens automáticos e manuais, pontuação, streak com dias de descanso, dia neutro e congelamentos. computeStreak em shared/rules/streak.ts com testes de todos os casos listados.

### Etapa 5 — Dieta e trocas
> Implemente a tela Dieta (docs/01 §3) com cardápio da fase, totais calculados a partir de `alimentos`, marcação de refeições, proteína do dia e trocas equivalentes (docs/03 §4, shared/rules/substitution.ts com testes).

### Etapa 6 — Progresso e diagnóstico
> Implemente a tela Progresso (docs/01 §4): peso diário com média móvel de 7 dias, variação semanal vs. faixa da fase, medidas a cada 4 semanas e o painel de diagnóstico do docs/02 §7 (shared/rules/diagnosis.ts com testes), com botão para aplicar ajuste_kcal.

### Etapa 7 — Compras
> Implemente a calculadora de custos do docs/03 §6: cadastro de preços, ranking de custo-benefício, lista do mês dos dois usuários e simulador de troca.

### Etapa 8 — Esposa (onboarding)
> Implemente o onboarding do docs/01 §9, gerando plano, fases, templates (docs/02 §8), cardápio e checklist para o usuário 2, com as mesmas regras.

### Etapa 9 — Casal: metas, competições, feed e conquistas
> Implemente o docs/04 §3 a §6: metas com progresso, duelo semanal automático (fechamento por Cron Trigger do Worker toda segunda 03:05 UTC), desafios personalizados, placar histórico, feed com reações, cutucada e conquistas.

### Etapa 10 — PWA e polimento
> Transforme em PWA: manifest, ícones, tema escuro, tela cheia no iOS ("Adicionar à Tela de Início") e cache básico do shell com service worker. Revise acessibilidade e desempenho (consultas agregadas, sem N+1). Adicione exportação de dados em JSON/CSV.

---

## Prompts úteis a qualquer momento

- "Rode typecheck, lint e testes e corrija o que falhar."
- "Crie uma nova migração para <mudança>. Não edite migrações antigas."
- "Revise este diff procurando bugs de fuso horário e queries sem filtro de user_id."
- "Atualize o CLAUDE.md com o que aprendemos nesta etapa."

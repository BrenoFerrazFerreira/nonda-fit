# Shape App — kit inicial

App web de treino, dieta e competição do casal, rodando de graça na Cloudflare (Workers + D1, com login próprio), feito com o Claude Code.

## O que tem neste kit

| Arquivo | Para quê |
|---|---|
| `CLAUDE.md` | Instruções do projeto que o Claude Code lê em toda sessão |
| `docs/01…05` | Especificação: telas, regras de treino, dieta, gamificação e roteiro de etapas |
| `migrations/0001_schema.sql` | Estrutura do banco D1 |
| `migrations/0002_seed_catalogo.sql` | 34 exercícios, 23 alimentos (TACO aprox.) e conquistas |
| `migrations/0003_seed_usuarios.sql` | **Seu perfil configurado**: plano de 52 semanas, fases, deloads, templates, cardápios, checklist e metas |
| `migrations/0004_login.sql` | Senha (hash), sessões e bloqueio contra força bruta |
| `.github/workflows/ci.yml` | Lint, typecheck, testes, build e migrações em todo PR |
| `.github/workflows/deploy.yml` | Migra o D1 e publica na Cloudflare a cada push na `main` |
| `wrangler.reference.jsonc` | Configuração do Worker/D1 para mesclar na Etapa 0 |

## Passo a passo

### 1. Pré-requisitos
- Node.js 22+, Git, conta no GitHub, conta gratuita na Cloudflare e o Claude Code instalado.

### 2. Criar o projeto
```bash
mkdir shape-app && cd shape-app
# copie o conteúdo deste kit para cá
git init
cp .dev.vars.example .dev.vars   
```

### 3. Ajustar seus dados
Em `migrations/0003_seed_usuarios.sql`, troque:
- `SEU_EMAIL@exemplo.com` e `EMAIL_ESPOSA@exemplo.com` pelos e-mails reais
- `SEU_NOME` e a `data_nascimento`
- `data_inicio` do plano (está `2026-12-14`, que é uma segunda-feira), se for começar em outra semana

Faça isso **antes do primeiro deploy**, porque migração aplicada não se edita depois.

### 4. Etapa 0 com o Claude Code
Abra `claude` na pasta e cole o prompt da **Etapa 0** de `docs/05-roteiro-prompts.md`.

### 5. Criar o banco D1
```bash
npx wrangler login
npx wrangler d1 create shape-db
```
Copie o `database_id` exibido para o `wrangler.jsonc`. Depois:
```bash
npm run db:migrate:local
npm run dev
```

### 6. GitHub + pipeline
1. Crie um repositório **privado** no GitHub e faça push.
2. Na Cloudflare: **My Profile → API Tokens → Create Token**, usando o modelo *Edit Cloudflare Workers* e adicionando a permissão **D1: Edit**.
3. No GitHub: **Settings → Secrets and variables → Actions** e crie:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID` (aparece na página inicial do painel da Cloudflare)
4. Push na `main` → o workflow **Deploy** aplica as migrações e publica. O site fica em `https://shape-app.<seu-subdominio>.workers.dev`.

### 7. Definir as senhas (depois da Etapa 1)
O app tem login próprio, com e-mail e senha. Não existe tela de cadastro: as senhas são definidas pelo terminal.
```bash
npm run set-password -- SEU_EMAIL@exemplo.com --local    # para testar no npm run dev
npm run set-password -- SEU_EMAIL@exemplo.com --remote   # no site publicado
npm run set-password -- EMAIL_ESPOSA@exemplo.com --remote
```
O script pede a senha sem mostrá-la na tela. Use o mesmo comando para resetar uma senha esquecida. Dentro do app dá pra trocar a senha e sair de outros aparelhos.

### 8. Instalar no iPhone
Abra o site no Safari → Compartilhar → **Adicionar à Tela de Início**.

### 9. Seguir as etapas
Siga `docs/05-roteiro-prompts.md` em ordem. **Depois da Etapa 2, use o app de verdade por uma semana** antes de continuar.

## Limites do plano grátis
O plano gratuito do D1 tem limites diários de leituras e escritas e de tamanho por banco, bem acima do que duas pessoas registrando treino e dieta usam. O `CLAUDE.md` já pede consultas agregadas (sem N+1) para ficar bem longe deles.

## Aviso
Calorias, macros e valores nutricionais são estimativas e pontos de partida. O app ajusta pelos seus dados reais; se puder, valide com um nutricionista ou educador físico.

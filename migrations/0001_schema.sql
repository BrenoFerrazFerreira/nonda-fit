-- 0001_schema.sql — estrutura do Shape App (Cloudflare D1 / SQLite)
-- Datas de dia: TEXT 'YYYY-MM-DD' (fuso America/Sao_Paulo). Timestamps: TEXT ISO UTC.

-- D1 já aplica chaves estrangeiras por padrão.

-- ===== Usuários e casa =====
CREATE TABLE casas (
  id          INTEGER PRIMARY KEY,
  nome        TEXT NOT NULL,
  criado_em   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE usuarios (
  id                  INTEGER PRIMARY KEY,
  casa_id             INTEGER NOT NULL REFERENCES casas(id),
  email               TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nome                TEXT NOT NULL,
  sexo                TEXT CHECK (sexo IN ('M','F')),
  data_nascimento     TEXT,
  altura_cm           REAL,
  fator_atividade     REAL NOT NULL DEFAULT 1.55,
  onboarding_completo INTEGER NOT NULL DEFAULT 0,
  criado_em           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE configuracoes_usuario (
  usuario_id       INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  fuso             TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  dias_descanso    TEXT NOT NULL DEFAULT '[0]',      -- JSON: 0=Dom ... 6=Sáb
  streak_min_pct   INTEGER NOT NULL DEFAULT 70,
  ajuste_kcal      INTEGER NOT NULL DEFAULT 0,       -- somado à meta da fase (entra/sai do carbo)
  meta_agua_ml     INTEGER NOT NULL DEFAULT 3500,
  meta_sono_h      REAL NOT NULL DEFAULT 7,
  meta_passos      INTEGER NOT NULL DEFAULT 7000     -- a fase pode sobrescrever
);

-- ===== Plano, fases e semana-padrão =====
CREATE TABLE planos (
  id           INTEGER PRIMARY KEY,
  usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome         TEXT NOT NULL,
  data_inicio  TEXT NOT NULL,           -- segunda-feira da semana 1
  ativo        INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_planos_usuario ON planos(usuario_id, ativo);

CREATE TABLE fases (
  id                 INTEGER PRIMARY KEY,
  plano_id           INTEGER NOT NULL REFERENCES planos(id) ON DELETE CASCADE,
  tipo               TEXT NOT NULL CHECK (tipo IN ('readaptacao','manutencao','bulking','minicut','deload','transicao','reavaliacao')),
  bloco              INTEGER,                -- nº do bloco de treino (null em deload/transição)
  semana_inicio      INTEGER NOT NULL,
  semana_fim         INTEGER NOT NULL,
  kcal               INTEGER NOT NULL,
  proteina_g         INTEGER NOT NULL,
  gordura_g          INTEGER NOT NULL,
  carbo_g            INTEGER NOT NULL,
  cardapio_tipo      TEXT NOT NULL CHECK (cardapio_tipo IN ('bulking','manutencao','minicut')),
  series_modo        TEXT NOT NULL DEFAULT 'normal' CHECK (series_modo IN ('normal','fixo_2','metade')),
  rir_alvo           TEXT NOT NULL DEFAULT '1-2',
  cardio_sessoes_min INTEGER NOT NULL DEFAULT 2,
  cardio_sessoes_max INTEGER NOT NULL DEFAULT 3,
  cardio_minutos     TEXT NOT NULL DEFAULT '20-30',
  meta_passos        INTEGER,                -- null = usa configuracoes_usuario.meta_passos
  observacao         TEXT
);
CREATE INDEX idx_fases_plano ON fases(plano_id, semana_inicio);

-- ===== Catálogo de exercícios e templates =====
CREATE TABLE exercicios (
  id                  INTEGER PRIMARY KEY,
  nome                TEXT NOT NULL UNIQUE,
  grupo_principal     TEXT NOT NULL,   -- peito, costas, ombro_lateral, ombro_anterior, ombro_posterior, biceps, triceps, quadriceps, posterior, gluteo, adutor, panturrilha, abdomen
  grupos_secundarios  TEXT,            -- JSON array
  tipo                TEXT NOT NULL CHECK (tipo IN ('composto','isolador')),
  membro              TEXT NOT NULL CHECK (membro IN ('superior','inferior','core')),
  equipamento         TEXT,
  dica                TEXT,
  alternativas        TEXT             -- JSON array de exercicios.id
);

CREATE TABLE templates_treino (
  id          INTEGER PRIMARY KEY,
  plano_id    INTEGER NOT NULL REFERENCES planos(id) ON DELETE CASCADE,
  codigo      TEXT NOT NULL,           -- SUP_A, INF_A, SUP_B, INF_B, DIA5
  nome        TEXT NOT NULL,
  foco        TEXT,
  opcional    INTEGER NOT NULL DEFAULT 0,
  UNIQUE (plano_id, codigo)
);

CREATE TABLE itens_template (
  id            INTEGER PRIMARY KEY,
  template_id   INTEGER NOT NULL REFERENCES templates_treino(id) ON DELETE CASCADE,
  exercicio_id  INTEGER NOT NULL REFERENCES exercicios(id),
  ordem         INTEGER NOT NULL,
  series        INTEGER NOT NULL,
  reps_min      INTEGER NOT NULL,
  reps_max      INTEGER NOT NULL,
  descanso_seg  INTEGER NOT NULL DEFAULT 90,
  por_lado      INTEGER NOT NULL DEFAULT 0,
  observacao    TEXT
);
CREATE INDEX idx_itens_template ON itens_template(template_id, ordem);

CREATE TABLE semana_padrao (
  plano_id      INTEGER NOT NULL REFERENCES planos(id) ON DELETE CASCADE,
  dia_semana    INTEGER NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),  -- 0=Dom
  tipo          TEXT NOT NULL CHECK (tipo IN ('treino','cardio','descanso','treino_ou_esporte')),
  template_id   INTEGER REFERENCES templates_treino(id),
  PRIMARY KEY (plano_id, dia_semana)
);

-- ===== Registros de treino e cardio =====
CREATE TABLE sessoes_treino (
  id            INTEGER PRIMARY KEY,
  usuario_id    INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  template_id   INTEGER REFERENCES templates_treino(id),
  data          TEXT NOT NULL,
  semana_plano  INTEGER,
  fase_tipo     TEXT,
  inicio        TEXT,
  fim           TEXT,
  series_planejadas INTEGER,
  series_feitas     INTEGER,
  concluida     INTEGER NOT NULL DEFAULT 0,
  notas         TEXT
);
CREATE INDEX idx_sessoes_usuario_data ON sessoes_treino(usuario_id, data);

CREATE TABLE series_registradas (
  id            INTEGER PRIMARY KEY,
  sessao_id     INTEGER NOT NULL REFERENCES sessoes_treino(id) ON DELETE CASCADE,
  exercicio_id  INTEGER NOT NULL REFERENCES exercicios(id),
  numero        INTEGER NOT NULL,
  carga_kg      REAL NOT NULL,
  reps          INTEGER NOT NULL,
  rir           INTEGER,
  aquecimento   INTEGER NOT NULL DEFAULT 0,
  pr            INTEGER NOT NULL DEFAULT 0,
  criado_em     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_series_sessao ON series_registradas(sessao_id);
CREATE INDEX idx_series_exercicio ON series_registradas(exercicio_id);

CREATE TABLE registros_cardio (
  id           INTEGER PRIMARY KEY,
  usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  data         TEXT NOT NULL,
  tipo         TEXT NOT NULL CHECK (tipo IN ('caminhada','bike','corrida','hiit','futebol','volei','outro')),
  minutos      INTEGER NOT NULL,
  intensidade  TEXT CHECK (intensidade IN ('leve','moderada','forte')),
  passos       INTEGER,
  notas        TEXT
);
CREATE INDEX idx_cardio_usuario_data ON registros_cardio(usuario_id, data);

-- ===== Corpo =====
CREATE TABLE registros_corpo (
  id           INTEGER PRIMARY KEY,
  usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  data         TEXT NOT NULL,
  peso_kg      REAL,
  cintura_cm   REAL,
  braco_cm     REAL,
  peito_cm     REAL,
  coxa_cm      REAL,
  bf_estimado  REAL,
  notas        TEXT,
  UNIQUE (usuario_id, data)
);

-- ===== Alimentação =====
CREATE TABLE alimentos (
  id              INTEGER PRIMARY KEY,
  nome            TEXT NOT NULL UNIQUE,
  grupo           TEXT NOT NULL CHECK (grupo IN ('proteina','carbo','fruta','laticinio','gordura','vegetal')),
  kcal_100g       REAL NOT NULL,
  proteina_100g   REAL NOT NULL,
  carbo_100g      REAL NOT NULL,
  gordura_100g    REAL NOT NULL,
  peso_unidade_g  REAL,          -- ex.: ovo 50, pão francês 50
  unidade_nome    TEXT,          -- 'ovo', 'pão', 'lata'
  estado          TEXT,          -- 'cozido', 'cru', 'drenado'... (estado em que a quantidade do cardápio é medida)
  fator_cru       REAL,          -- g cru por g pronto (para lista de compras): arroz ~0,4; feijão ~0,45; carnes ~1,35
  fonte           TEXT NOT NULL DEFAULT 'TACO (aprox.)'
);

CREATE TABLE cardapios (
  id          INTEGER PRIMARY KEY,
  plano_id    INTEGER NOT NULL REFERENCES planos(id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL CHECK (tipo IN ('bulking','manutencao','minicut')),
  nome        TEXT NOT NULL,
  UNIQUE (plano_id, tipo)
);

CREATE TABLE refeicoes (
  id           INTEGER PRIMARY KEY,
  cardapio_id  INTEGER NOT NULL REFERENCES cardapios(id) ON DELETE CASCADE,
  nome         TEXT NOT NULL,
  ordem        INTEGER NOT NULL,
  horario      TEXT
);

CREATE TABLE itens_refeicao (
  id            INTEGER PRIMARY KEY,
  refeicao_id   INTEGER NOT NULL REFERENCES refeicoes(id) ON DELETE CASCADE,
  alimento_id   INTEGER NOT NULL REFERENCES alimentos(id),
  quantidade_g  REAL NOT NULL,
  ordem         INTEGER NOT NULL DEFAULT 1
);

-- Trocas e refeições feitas no dia
CREATE TABLE refeicoes_dia (
  usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  data         TEXT NOT NULL,
  refeicao_id  INTEGER NOT NULL REFERENCES refeicoes(id),
  feita        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario_id, data, refeicao_id)
);

CREATE TABLE trocas_dia (
  usuario_id        INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  data              TEXT NOT NULL,
  item_refeicao_id  INTEGER NOT NULL REFERENCES itens_refeicao(id),
  alimento_id       INTEGER NOT NULL REFERENCES alimentos(id),
  quantidade_g      REAL NOT NULL,
  PRIMARY KEY (usuario_id, data, item_refeicao_id)
);

CREATE TABLE precos_alimentos (
  id               INTEGER PRIMARY KEY,
  casa_id          INTEGER NOT NULL REFERENCES casas(id) ON DELETE CASCADE,
  alimento_id      INTEGER NOT NULL REFERENCES alimentos(id),
  mercado          TEXT,
  preco            REAL NOT NULL,           -- R$
  embalagem_g      REAL NOT NULL,           -- g ou ml da embalagem (no estado de compra)
  embalagem_desc   TEXT,                    -- 'pacote 5 kg', 'cartela 30 ovos'
  data             TEXT NOT NULL
);
CREATE INDEX idx_precos ON precos_alimentos(casa_id, alimento_id, data);

-- ===== Checklist, pontuação e streak =====
CREATE TABLE itens_checklist (
  id           INTEGER PRIMARY KEY,
  usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  codigo       TEXT NOT NULL,     -- treino, cardio, proteina, refeicoes, agua, sono, passos, pesagem, ou custom_*
  titulo       TEXT NOT NULL,
  pontos       INTEGER NOT NULL,
  dias_tipo    TEXT NOT NULL DEFAULT 'todos',  -- 'todos' | 'treino' | 'cardio' | JSON de tipos
  automatico   INTEGER NOT NULL DEFAULT 0,
  ativo        INTEGER NOT NULL DEFAULT 1,
  ordem        INTEGER NOT NULL,
  UNIQUE (usuario_id, codigo)
);

CREATE TABLE checks_diarios (
  usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  data         TEXT NOT NULL,
  codigo       TEXT NOT NULL,
  feito        INTEGER NOT NULL DEFAULT 0,
  valor        REAL,                 -- ml de água, horas de sono, passos...
  PRIMARY KEY (usuario_id, data, codigo)
);

CREATE TABLE pontuacoes_diarias (
  usuario_id        INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  data              TEXT NOT NULL,
  tipo_dia          TEXT NOT NULL,      -- treino | cardio | descanso | treino_ou_esporte
  pontos            INTEGER NOT NULL,
  pontos_possiveis  INTEGER NOT NULL,
  percentual        REAL NOT NULL,
  status_streak     TEXT NOT NULL CHECK (status_streak IN ('conta','neutro','falhou','congelado','em_andamento')),
  PRIMARY KEY (usuario_id, data)
);

CREATE TABLE estatisticas_usuario (
  usuario_id      INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  streak_atual    INTEGER NOT NULL DEFAULT 0,
  melhor_streak   INTEGER NOT NULL DEFAULT 0,
  congelamentos   INTEGER NOT NULL DEFAULT 0,
  atualizado_em   TEXT
);

-- ===== Metas =====
CREATE TABLE metas (
  id              INTEGER PRIMARY KEY,
  usuario_id      INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo            TEXT NOT NULL CHECK (tipo IN ('peso','bf','cintura','carga','frequencia','streak','custom')),
  titulo          TEXT NOT NULL,
  exercicio_id    INTEGER REFERENCES exercicios(id),
  valor_inicial   REAL,
  valor_alvo      REAL NOT NULL,
  valor_atual     REAL,            -- só para tipo custom
  unidade         TEXT,
  data_inicio     TEXT NOT NULL,
  prazo           TEXT,
  status          TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa','atingida','arquivada')),
  atingida_em     TEXT
);

-- ===== Competições =====
CREATE TABLE competicoes (
  id              INTEGER PRIMARY KEY,
  casa_id         INTEGER NOT NULL REFERENCES casas(id) ON DELETE CASCADE,
  tipo            TEXT NOT NULL CHECK (tipo IN ('duelo_semanal','desafio')),
  titulo          TEXT NOT NULL,
  metrica         TEXT NOT NULL CHECK (metrica IN ('pontuacao_semanal','aderencia_media','dias_100','treinos_concluidos','minutos_cardio','passos_total','streak_maior','pesagens')),
  data_inicio     TEXT NOT NULL,
  data_fim        TEXT NOT NULL,
  premio          TEXT,
  criado_por      INTEGER REFERENCES usuarios(id),
  status          TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa','encerrada','cancelada')),
  vencedor_id     INTEGER REFERENCES usuarios(id),   -- null + encerrada = empate
  resultado_json  TEXT                                -- placar final detalhado
);
CREATE INDEX idx_competicoes_casa ON competicoes(casa_id, status, data_fim);

-- ===== Feed, reações e conquistas =====
CREATE TABLE eventos_feed (
  id          INTEGER PRIMARY KEY,
  casa_id     INTEGER NOT NULL REFERENCES casas(id) ON DELETE CASCADE,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL,
  payload     TEXT,                 -- JSON
  criado_em   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_feed_casa ON eventos_feed(casa_id, criado_em DESC);

CREATE TABLE reacoes (
  evento_id   INTEGER NOT NULL REFERENCES eventos_feed(id) ON DELETE CASCADE,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  emoji       TEXT NOT NULL,
  PRIMARY KEY (evento_id, usuario_id)
);

CREATE TABLE conquistas (
  id          INTEGER PRIMARY KEY,
  codigo      TEXT NOT NULL UNIQUE,
  titulo      TEXT NOT NULL,
  descricao   TEXT NOT NULL,
  icone       TEXT NOT NULL
);

CREATE TABLE conquistas_usuario (
  usuario_id    INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  conquista_id  INTEGER NOT NULL REFERENCES conquistas(id),
  data          TEXT NOT NULL,
  PRIMARY KEY (usuario_id, conquista_id)
);

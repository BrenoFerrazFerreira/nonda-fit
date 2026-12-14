-- 0003_seed_usuarios.sql — casa, usuários e o plano completo do usuário 1.
-- ⚠️ ANTES DO PRIMEIRO DEPLOY: troque os 2 e-mails abaixo pelos e-mails reais
--    (os mesmos que você vai liberar no Cloudflare Access) e o nome.

INSERT INTO casas (id, nome) VALUES (1, 'Nossa casa');

INSERT INTO usuarios (id, casa_id, email, nome, sexo, data_nascimento, altura_cm, fator_atividade, onboarding_completo) VALUES
 (1, 1, 'breno@gmail.com',     'Breno', 'M', '2005-03-30', 192, 1.55, 1),   -- ajuste a data de nascimento (21 anos)
 (2, 1, 'amanda@exemplo.com',  'Amanda',   'F', '2003-11-20',          160, 1.55, 0);  -- completa no onboarding

INSERT INTO configuracoes_usuario (usuario_id, fuso, dias_descanso, streak_min_pct, ajuste_kcal, meta_agua_ml, meta_sono_h, meta_passos) VALUES
 (1, 'America/Sao_Paulo', '[0]', 70, 0, 3500, 7, 7000),
 (2, 'America/Sao_Paulo', '[0]', 70, 0, 2500, 7, 7000);

INSERT INTO estatisticas_usuario (usuario_id) VALUES (1), (2);

-- ===== Plano do usuário 1 =====
INSERT INTO planos (id, usuario_id, nome, data_inicio, ativo) VALUES
 (1, 1, 'Ano 1 — Recomposição e ganho limpo', '2026-12-14', 1);

INSERT INTO fases (plano_id, tipo, bloco, semana_inicio, semana_fim, kcal, proteina_g, gordura_g, carbo_g, cardapio_tipo, series_modo, rir_alvo, cardio_sessoes_min, cardio_sessoes_max, cardio_minutos, meta_passos, observacao) VALUES
 (1, 'readaptacao', 1,     1,  2, 3000, 175, 80, 395, 'manutencao', 'fixo_2', '3',   2, 2, '20-30', NULL, 'Volta aos treinos: 2 séries por exercício, longe da falha.'),
 (1, 'manutencao',  1,     3,  7, 3000, 175, 80, 395, 'manutencao', 'normal', '1-2', 2, 3, '20-30', NULL, 'Memória muscular: recuperar o que perdeu.'),
 (1, 'deload',      NULL,  8,  8, 3000, 175, 80, 395, 'manutencao', 'metade', '3',   2, 2, '20-30', NULL, NULL),
 (1, 'bulking',     2,     9, 14, 3300, 180, 85, 455, 'bulking',    'normal', '1-2', 2, 3, '20-30', NULL, 'Ganho limpo: +0,1 a +0,15 kg/semana.'),
 (1, 'deload',      NULL, 15, 15, 3300, 180, 85, 455, 'bulking',    'metade', '3',   2, 2, '20-30', NULL, NULL),
 (1, 'bulking',     3,    16, 21, 3300, 180, 85, 455, 'bulking',    'normal', '1-2', 2, 3, '20-30', NULL, NULL),
 (1, 'deload',      NULL, 22, 22, 3300, 180, 85, 455, 'bulking',    'metade', '3',   2, 2, '20-30', NULL, NULL),
 (1, 'minicut',     4,    23, 28, 2700, 190, 70, 328, 'minicut',    'normal', '1-2', 3, 4, '25-35', 9000, 'Perda de 0,4 a 0,7 kg/semana. Manter cargas.'),
 (1, 'transicao',   NULL, 29, 29, 3100, 180, 80, 415, 'manutencao', 'metade', '3',   2, 2, '20-30', NULL, 'Deload + volta gradual das calorias.'),
 (1, 'bulking',     5,    30, 35, 3300, 180, 85, 455, 'bulking',    'normal', '1-2', 2, 3, '20-30', NULL, NULL),
 (1, 'deload',      NULL, 36, 36, 3300, 180, 85, 455, 'bulking',    'metade', '3',   2, 2, '20-30', NULL, NULL),
 (1, 'bulking',     6,    37, 42, 3300, 180, 85, 455, 'bulking',    'normal', '1-2', 2, 3, '20-30', NULL, NULL),
 (1, 'deload',      NULL, 43, 43, 3300, 180, 85, 455, 'bulking',    'metade', '3',   2, 2, '20-30', NULL, NULL),
 (1, 'minicut',     7,    44, 49, 2700, 190, 70, 328, 'minicut',    'normal', '1-2', 3, 4, '25-35', 9000, 'Mini-cut final do ano 1.'),
 (1, 'deload',      NULL, 50, 50, 3100, 180, 80, 415, 'manutencao', 'metade', '3',   2, 2, '20-30', NULL, NULL),
 (1, 'reavaliacao', NULL, 51, 52, 3100, 180, 80, 415, 'manutencao', 'normal', '1-2', 2, 3, '20-30', NULL, 'Medir tudo, comparar fotos e planejar o ano 2.');

-- ===== Templates de treino =====
INSERT INTO templates_treino (id, plano_id, codigo, nome, foco, opcional) VALUES
 (1, 1, 'SUP_A', 'Superior A', 'Força',                         0),
 (2, 1, 'INF_A', 'Inferior A', 'Quadríceps',                    0),
 (3, 1, 'SUP_B', 'Superior B', 'Hipertrofia',                   0),
 (4, 1, 'INF_B', 'Inferior B', 'Posterior e joelho',            0),
 (5, 1, 'DIA5',  'Dia 5',      'Prioridade: ombro, costas e braço', 1);

INSERT INTO itens_template (template_id, exercicio_id, ordem, series, reps_min, reps_max, descanso_seg, por_lado, observacao) VALUES
 -- Superior A
 (1, 1,  1, 4, 6, 10, 150, 0, NULL),
 (1, 2,  2, 3, 6, 10, 150, 0, NULL),
 (1, 3,  3, 2, 8, 12, 150, 0, NULL),
 (1, 4,  4, 3, 8, 12, 120, 0, NULL),
 (1, 5,  5, 3, 12, 20, 90, 0, NULL),
 (1, 6,  6, 2, 10, 15, 90, 0, NULL),
 (1, 7,  7, 2, 10, 15, 90, 0, NULL),
 -- Inferior A
 (2, 8,  1, 3, 6, 10, 180, 0, 'Pode trocar por agachamento livre.'),
 (2, 9,  2, 3, 8, 10, 150, 0, NULL),
 (2, 10, 3, 2, 10, 15, 150, 0, NULL),
 (2, 11, 4, 2, 12, 15, 90, 0, NULL),
 (2, 12, 5, 3, 10, 15, 90, 0, NULL),
 (2, 13, 6, 3, 10, 15, 60, 0, NULL),
 -- Superior B
 (3, 14, 1, 3, 8, 12, 150, 0, NULL),
 (3, 15, 2, 3, 8, 12, 150, 0, NULL),
 (3, 16, 3, 2, 10, 12, 120, 0, NULL),
 (3, 17, 4, 3, 12, 15, 90, 0, NULL),
 (3, 5,  5, 3, 12, 20, 90, 0, NULL),
 (3, 18, 6, 2, 12, 20, 90, 0, NULL),
 (3, 19, 7, 2, 10, 15, 90, 0, NULL),
 (3, 20, 8, 2, 10, 15, 90, 0, NULL),
 -- Inferior B
 (4, 21, 1, 3, 8, 10, 150, 0, 'Pode trocar por hip thrust.'),
 (4, 23, 2, 3, 8, 12, 120, 1, NULL),
 (4, 24, 3, 3, 10, 15, 90, 0, NULL),
 (4, 25, 4, 2, 12, 15, 90, 0, NULL),
 (4, 26, 5, 3, 12, 20, 60, 0, NULL),
 (4, 27, 6, 3, 10, 15, 60, 0, 'Prancha: 30–60 s por série.'),
 -- Dia 5 (opcional)
 (5, 5,  1, 4, 15, 20, 60, 0, NULL),
 (5, 28, 2, 3, 10, 12, 90, 1, NULL),
 (5, 18, 3, 3, 15, 20, 60, 0, NULL),
 (5, 7,  4, 3, 10, 12, 0,  0, 'Superset com o tríceps: sem descanso entre os dois.'),
 (5, 6,  5, 3, 10, 12, 90, 0, 'Superset com a rosca.');

INSERT INTO semana_padrao (plano_id, dia_semana, tipo, template_id) VALUES
 (1, 0, 'descanso',          NULL),
 (1, 1, 'treino',            1),
 (1, 2, 'treino',            2),
 (1, 3, 'cardio',            NULL),
 (1, 4, 'treino',            3),
 (1, 5, 'treino',            4),
 (1, 6, 'treino_ou_esporte', 5);

-- ===== Cardápios =====
INSERT INTO cardapios (id, plano_id, tipo, nome) VALUES
 (1, 1, 'bulking',    'Bulking ~3.300 kcal'),
 (2, 1, 'manutencao', 'Manutenção ~3.000 kcal'),
 (3, 1, 'minicut',    'Mini-cut ~2.700 kcal');

INSERT INTO refeicoes (id, cardapio_id, nome, ordem, horario) VALUES
 (1,  1, 'Café da manhã', 1, '07:00'), (2,  1, 'Almoço', 2, '12:00'), (3,  1, 'Lanche', 3, '16:00'), (4,  1, 'Jantar', 4, '20:00'), (5,  1, 'Ceia', 5, '22:30'),
 (6,  2, 'Café da manhã', 1, '07:00'), (7,  2, 'Almoço', 2, '12:00'), (8,  2, 'Lanche', 3, '16:00'), (9,  2, 'Jantar', 4, '20:00'), (10, 2, 'Ceia', 5, '22:30'),
 (11, 3, 'Café da manhã', 1, '07:00'), (12, 3, 'Almoço', 2, '12:00'), (13, 3, 'Lanche', 3, '16:00'), (14, 3, 'Jantar', 4, '20:00'), (15, 3, 'Ceia', 5, '22:30');

INSERT INTO itens_refeicao (refeicao_id, alimento_id, quantidade_g, ordem) VALUES
 -- BULKING
 (1, 1, 150, 1), (1, 10, 80, 2), (1, 16, 300, 3), (1, 15, 100, 4),
 (2, 8, 300, 1), (2, 9, 150, 2), (2, 2, 150, 3), (2, 20, 5, 4), (2, 22, 50, 5), (2, 23, 50, 6),
 (3, 11, 100, 1), (3, 6, 85, 2), (3, 15, 100, 3),
 (4, 8, 300, 1), (4, 9, 150, 2), (4, 4, 120, 3), (4, 20, 5, 4),
 (5, 16, 300, 1), (5, 18, 20, 2),
 -- MANUTENÇÃO (arroz 200 g)
 (6, 1, 150, 1), (6, 10, 80, 2), (6, 16, 300, 3), (6, 15, 100, 4),
 (7, 8, 200, 1), (7, 9, 150, 2), (7, 2, 150, 3), (7, 20, 5, 4), (7, 22, 50, 5), (7, 23, 50, 6),
 (8, 11, 100, 1), (8, 6, 85, 2), (8, 15, 100, 3),
 (9, 8, 200, 1), (9, 9, 150, 2), (9, 4, 120, 3), (9, 20, 5, 4),
 (10, 16, 300, 1), (10, 18, 20, 2),
 -- MINI-CUT (arroz 150 g, sem banana no lanche, sem amendoim)
 (11, 1, 150, 1), (11, 10, 80, 2), (11, 16, 300, 3), (11, 15, 100, 4),
 (12, 8, 150, 1), (12, 9, 150, 2), (12, 2, 150, 3), (12, 20, 5, 4), (12, 22, 50, 5), (12, 23, 50, 6),
 (13, 11, 100, 1), (13, 6, 85, 2),
 (14, 8, 150, 1), (14, 9, 150, 2), (14, 4, 120, 3), (14, 20, 5, 4),
 (15, 16, 300, 1);

-- ===== Checklist (os dois usuários) =====
INSERT INTO itens_checklist (usuario_id, codigo, titulo, pontos, dias_tipo, automatico, ativo, ordem) VALUES
 (1, 'treino',    'Treino do dia',     30, 'treino', 1, 1, 1),
 (1, 'cardio',    'Cardio / esporte',  20, 'cardio', 1, 1, 2),
 (1, 'proteina',  'Bati a proteína',   20, 'todos',  1, 1, 3),
 (1, 'refeicoes', 'Segui o cardápio',  15, 'todos',  1, 1, 4),
 (1, 'agua',      'Água (3,5 L)',      10, 'todos',  0, 1, 5),
 (1, 'sono',      'Dormi 7h+',         10, 'todos',  0, 1, 6),
 (1, 'passos',    'Meta de passos',    10, 'todos',  0, 1, 7),
 (1, 'pesagem',   'Pesei em jejum',     5, 'todos',  1, 1, 8),
 (2, 'treino',    'Treino do dia',     30, 'treino', 1, 1, 1),
 (2, 'cardio',    'Cardio / esporte',  20, 'cardio', 1, 1, 2),
 (2, 'proteina',  'Bati a proteína',   20, 'todos',  1, 1, 3),
 (2, 'refeicoes', 'Segui o cardápio',  15, 'todos',  1, 1, 4),
 (2, 'agua',      'Água (2,5 L)',      10, 'todos',  0, 1, 5),
 (2, 'sono',      'Dormi 7h+',         10, 'todos',  0, 1, 6),
 (2, 'passos',    'Meta de passos',    10, 'todos',  0, 1, 7),
 (2, 'pesagem',   'Pesei em jejum',     5, 'todos',  1, 1, 8);

-- ===== Ponto de partida e metas do usuário 1 =====
INSERT INTO registros_corpo (usuario_id, data, peso_kg, bf_estimado, notas) VALUES
 (1, '2026-12-14', 86.0, 13.5, 'BF estimado visualmente (12–15%). Medir cintura, braço, peito e coxa na 1ª semana.');

INSERT INTO metas (usuario_id, tipo, titulo, exercicio_id, valor_inicial, valor_alvo, unidade, data_inicio, prazo) VALUES
 (1, 'peso',       'Ano 1: ~91 kg (90–93) com ~12% BF',      NULL, 86.0, 91.0, 'kg',         '2026-12-14', '2027-12-13'),
 (1, 'bf',         'BF ~12% no fim do ano 1',                NULL, 13.5, 12.0, '%',          '2026-12-14', '2027-12-13'),
 (1, 'frequencia', 'Treinar 4+ vezes por semana',            NULL, 0,    4,    'treinos/sem','2026-12-14', NULL),
 (1, 'streak',     'Primeiro streak de 30 dias',             NULL, 0,    30,   'dias',       '2026-12-14', '2027-02-28'),
 (1, 'peso',       'Longo prazo: 95–100 kg com 10–13% BF',   NULL, 86.0, 97.5, 'kg',         '2026-12-14', '2029-06-30');

-- ===== Primeiro duelo semanal =====
INSERT INTO competicoes (casa_id, tipo, titulo, metrica, data_inicio, data_fim, premio, criado_por) VALUES
 (1, 'duelo_semanal', 'Duelo da semana 1', 'pontuacao_semanal', '2026-12-14', '2026-12-20', 'Quem ganhar escolhe o jantar 😄', 1);

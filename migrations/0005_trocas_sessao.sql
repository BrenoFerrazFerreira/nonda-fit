-- 0005_trocas_sessao.sql — troca de exercício válida só para uma sessão (docs/01 §2.1).
-- A troca permanente no template fica para o editor do programa (Etapa 3).

CREATE TABLE trocas_sessao (
  sessao_id         INTEGER NOT NULL REFERENCES sessoes_treino(id) ON DELETE CASCADE,
  item_template_id  INTEGER NOT NULL REFERENCES itens_template(id) ON DELETE CASCADE,
  exercicio_id      INTEGER NOT NULL REFERENCES exercicios(id),
  PRIMARY KEY (sessao_id, item_template_id)
);

# 01 — Escopo funcional

Navegação inferior fixa (estilo app): **Hoje · Treino · Dieta · Progresso · Casal**. Menu "mais" (⋯) com **Guia**, **Compras** e **Configurações**.

---

## 1. Hoje (tela inicial)

O resumo do dia, montado a partir da semana do plano e da fase atual.

- Cabeçalho: "Semana 5 de 52 · Bloco 1 · Manutenção" e um selo se for **semana de deload** ou **mini-cut**.
- Card **Treino de hoje**: nome do treino (ex.: Superior A), duração estimada e botão "Começar". Em dia de descanso: "Descanso 😴". Em dia de cardio: tipo e minutos sugeridos.
- Card **Metas de hoje**: kcal, proteína, carboidrato e gordura da fase (já com `ajuste_kcal`), mais passos e água.
- **Checklist do dia** (ver `04-gamificacao.md`), com itens automáticos já marcados (ex.: treino concluído marca "Treino").
- Anel de **pontuação do dia** (%), 🔥 **streak atual** e o placar da semana contra a esposa ("Você 82% × 76% Ela").

**Aceite:** abrir o app às 6h de segunda mostra o treino de segunda; o mesmo vale às 23h59 de domingo para o domingo (fuso de São Paulo).

## 2. Treino

### 2.1 Sessão de treino (modo academia)
- Lista dos exercícios do template do dia, com séries × reps, descanso e uma dica curta.
- Para cada série: carga e repetições já **pré-preenchidas com a última sessão** e campo de RIR opcional. Tocar "✓" registra.
- **Sugestão de progressão** por exercício, seguindo a dupla progressão (`02-regras-treino.md`): "Semana passada: 30 kg · 12/12/12 → suba para 32 kg".
- **Timer de descanso** automático depois de cada série (150 s em compostos, 90 s em isoladores), com vibração ou aviso sonoro.
- Na fase de readaptação, mostrar só 2 séries; no deload, metade das séries (arredondando para cima, mínimo 1).
- Trocar o exercício por uma alternativa do catálogo naquela sessão, ou permanentemente no template.
- Ao finalizar: resumo (volume total, PRs batidos) e um evento no feed do casal.

### 2.2 Calendário de treinos
- Visão mensal e semanal: dias planejados (treino, cardio, descanso, esporte) e o que foi feito (✓, parcial, ✗).
- Faixas coloridas por fase: readaptação, manutenção, bulking, mini-cut e **deload** (deload em destaque).
- Tocar num dia abre o registro daquele dia.

### 2.3 Meu programa (editor)
- Editar templates (exercícios, ordem, séries, faixa de reps, descanso) e a semana-padrão (qual template cai em cada dia, quais dias são descanso).
- Editar o calendário de fases (início e fim de cada bloco e tipo de fase).
- **Validador de volume:** mostra as séries semanais por grupo muscular e avisa se ficar abaixo de 10 ou acima de 20.

### 2.4 Histórico
- Por exercício: gráfico de carga máxima e de 1RM estimado (Epley), além da lista de sessões.
- Lista de PRs.

### 2.5 Cardio e esporte
- Registro rápido: tipo (caminhada, bike, corrida, HIIT, futebol, vôlei, outro), minutos, intensidade (leve, moderada, forte) e passos.
- Mostra a meta semanal da fase ("2 de 3 sessões").

## 3. Dieta

- **Cardápio do dia** conforme a fase (3.000 / 3.300 / 2.700 kcal), com o total de cada refeição e do dia.
- **Trocas:** em cada item, um botão "trocar" lista alimentos do mesmo grupo, com a quantidade equivalente já calculada (`03-regras-dieta.md`). A troca pode valer só para hoje ou ficar fixa no cardápio.
- Marcar refeição como feita, o que alimenta o item "Refeições" do checklist.
- Campo simples de "proteína do dia" (soma automática das refeições marcadas, editável).

## 4. Progresso (guia de peso)

- Registro diário de peso (em jejum). O gráfico mostra o peso diário (pontos) e a **média móvel de 7 dias** (linha).
- **Variação semanal da média** comparada com a faixa-alvo da fase (bulking: +0,1 a +0,15 kg/semana; mini-cut: −0,4 a −0,7 kg/semana).
- Medidas a cada 4 semanas (cintura, braço, peito, coxa), com um lembrete.
- **Painel de diagnóstico** que aplica a tabela de interpretação (`02-regras-treino.md` §7) e sugere ação: "Cintura +2 cm em 4 semanas e força estável → reduzir 200 kcal". Botão "Aplicar ajuste" altera `ajuste_kcal`.
- Fotos de progresso: **fora do MVP** (avaliar depois com R2).

## 5. Casal (motivação)

- **Placar da semana** (segunda a domingo): aderência de cada um, dias 100%, PRs e quem está na frente.
- **Competições:** duelo semanal automático e desafios personalizados com prêmio em texto ("quem perder paga o açaí").
- **Streaks** dos dois lado a lado.
- **Metas** de cada um com barra de progresso.
- **Feed** de eventos (treino concluído, PR, meta atingida, streak de 7/30/100 dias) com reações por emoji (🔥💪👏😂) e um botão "cutucar" para quem ainda não treinou hoje.
- **Conquistas** (badges).

## 6. Guia

Páginas estáticas em Markdown, renderizadas no app: regras de treino, como progredir, quando fazer deload, como ler o peso, cardápio e trocas, joelho e esporte. O conteúdo vem de `02` e `03`, em linguagem simples.

## 7. Compras (calculadora de custos)

Ver `03-regras-dieta.md` §6. Resumo:
- Cadastro de preços por mercado (preço e embalagem).
- **Ranking de custo-benefício:** R$ por 30 g de proteína e R$ por 1.000 kcal.
- **Lista do mês:** quantidade de cada alimento para 30 dias, calculada a partir do cardápio da fase de cada usuário, somando os dois. Mostra o número de embalagens e o custo total.
- Simulação "e se eu trocar X por Y?" com a economia mensal.

## 8. Configurações

- Perfil: nome, data de nascimento, altura, sexo e nível de atividade.
- Dias de descanso da semana (afeta o streak), fuso e meta de passos.
- Itens do checklist (ativar ou desativar, pontos).
- Ajuste manual de kcal (`ajuste_kcal`).
- Exportar dados (JSON/CSV).

## 9. Onboarding (usuário 2 / esposa)

Assistente em 5 passos: dados corporais → objetivo (ganhar, manter ou perder) → dias de treino por semana (3, 4 ou 5) → dias de descanso → revisão. Gera o plano dela com as mesmas regras de `02` e `03` e um template proporcional aos dias escolhidos (3 dias: Full Body A/B/C; 4 dias: Upper/Lower; 5 dias: Upper/Lower + dia de prioridade). Fica para a etapa 8 do roteiro.

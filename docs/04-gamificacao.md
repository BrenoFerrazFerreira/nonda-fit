# 04 — Gamificação: checklist, pontuação, streaks, metas e competições

Objetivo: o casal se motivar com **justiça**. Por isso tudo é medido em **aderência ao próprio plano (%)**, nunca em cargas absolutas ou peso, porque cada um tem um plano diferente.

## 1. Checklist diário

Itens padrão (editáveis em Configurações):

| Código | Item | Pontos | Quando aparece | Marcação |
|---|---|---|---|---|
| `treino` | Treino do dia | 30 | dias de treino | **auto** ao finalizar a sessão (≥ 70% das séries planejadas) |
| `cardio` | Cardio / esporte | 20 | dias de cardio; opcional no sábado | **auto** ao registrar cardio ≥ 20 min |
| `proteina` | Bati a proteína | 20 | todos os dias | auto (≥ 90% da meta) ou manual |
| `refeicoes` | Segui o cardápio | 15 | todos os dias | auto (≥ 80% das refeições marcadas) ou manual |
| `agua` | Água (3,5 L) | 10 | todos os dias | manual (contador de copos) |
| `sono` | Dormi 7h+ | 10 | todos os dias | manual (horas) |
| `passos` | Meta de passos | 10 | todos os dias | manual (número de passos) |
| `pesagem` | Pesei em jejum | 5 | todos os dias | auto ao registrar peso |

**Pontuação do dia** = pontos feitos / pontos possíveis **dos itens que aparecem naquele tipo de dia** × 100.

Sábado (`treino_ou_esporte`): `treino` OU `cardio` vale 30. Se fizer os dois, conta só uma vez (sem bônus).

## 2. Streak 🔥

- Um dia **conta** se a pontuação for ≥ `user_settings.streak_min_pct` (padrão **70%**).
- **Dias de descanso configurados** (`user_settings.dias_descanso`, padrão `[0]` = domingo) **não quebram** o streak: valem os itens de nutrição/sono, e o dia conta se ≥ 70% desses. Se não atingir, o dia é "neutro" (não soma nem quebra).
- **Congelamento ❄️:** ganha 1 a cada 14 dias seguidos de streak (máx. 2 guardados). Se um dia falhar e houver congelamento, ele é gasto automaticamente e o streak continua (sem somar aquele dia).
- O dia só "fecha" à meia-noite (São Paulo). Até lá, o dia atual aparece como "em andamento" e não quebra nada.
- Guardar `streak_atual`, `melhor_streak` e `congelamentos` em `estatisticas_usuario`, recalculado de forma incremental. Função pura `computeStreak(dias, config)` em `shared/rules/streak.ts`, com testes para: descanso, congelamento, dia em andamento e virada de fuso.

## 3. Metas

Tipos: `peso`, `bf`, `cintura`, `carga` (exercício + kg), `frequencia` (treinos/semana), `streak` (dias), `custom` (texto + valor manual).

- Progresso = `(atual − inicial) / (alvo − inicial)`, limitado a 0–100%.
- Prazo opcional. Mostra "no ritmo / atrasado" comparando o progresso com o tempo decorrido.
- Ao atingir: evento no feed + conquista.

## 4. Competições entre o casal

### 4.1 Duelo semanal (automático, toda semana)
- Semana de segunda a domingo (São Paulo).
- **Pontuação semanal** = média da pontuação diária (%) dos 7 dias (dias neutros de descanso ficam fora da média)
  - **+3** por dia com 100%
  - **+5** por PR (máx. 15 por semana)
  - **+5** se cumpriu toda a meta de cardio da semana
- Empate: vence quem tem o maior streak. Persistindo, empate.
- No domingo à noite / segunda de manhã: o resultado fecha, gera evento no feed e soma no **placar histórico** ("Você 12 × 9 Ela").

### 4.2 Desafios personalizados
Criados por qualquer um dos dois, com: título, métrica, início, fim e prêmio (texto livre).

Métricas disponíveis:
- `aderencia_media` (padrão)
- `dias_100` (número de dias com 100%)
- `treinos_concluidos`
- `minutos_cardio`
- `passos_total`
- `streak_maior`
- `pesagens` (consistência de pesagem)

Exemplo: "Dezembro sem falhar — quem tiver mais dias 100% escolhe o restaurante".

### 4.3 Placar ao vivo
Na tela Casal e no topo de Hoje: barras lado a lado e quantos pontos faltam para virar.

## 5. Feed e reações

Eventos (`eventos_feed`): `treino_concluido`, `pr`, `meta_atingida`, `streak_marco` (7, 14, 30, 60, 100, 200, 365), `duelo_vencido`, `desafio_criado`, `desafio_vencido`, `cutucada`.

- Reações por emoji (🔥💪👏😂❤️), uma por pessoa por evento (pode trocar).
- **Cutucar:** disponível depois das 18h se o parceiro ainda não marcou treino/cardio num dia que tem treino. Máximo 1 por dia. Aparece como banner para quem recebeu.

## 6. Conquistas (badges)

Seed em `conquistas`: primeiro treino, streak 7/30/100, primeira semana perfeita (7 dias ≥ 70%), 10 PRs, 50 treinos, deload respeitado (fez o deload sem pular), mini-cut concluído, venceu 3 duelos seguidos, meta de peso do ano 1. Concedidas por checagens após cada evento relevante.

## 7. Notificações (fora do MVP)

Web Push no iOS só funciona com o app instalado na Tela de Início. Avaliar na etapa final. No MVP, os avisos ficam dentro do app (banners).

# 02 — Regras de treino

Perfil base (usuário 1): homem, 21 anos, 1,92 m, 86 kg, BF estimado de 12–15%, 3 anos de treino, parado desde set/2026. Objetivos: ~91 kg (faixa de 90–93) com ~12% de BF em 12 meses e 95–100 kg com 10–13% em 2–3 anos, sem prejudicar joelho e esportes (vôlei, futebol, corrida).

## 1. Princípios (o app precisa aplicar)

| Variável | Regra |
|---|---|
| Volume | 8–10 séries/músculo/semana na readaptação; 12–18 no resto. Só séries de trabalho contam (aquecimento não). **Validador:** séries do `grupo_principal` contam 1; dos `grupos_secundarios`, 0,5. Alerta abaixo de 8 ou acima de 20 nos grupos principais (peito, costas, ombro lateral, quadríceps, posterior, bíceps, tríceps), considerando o Dia 5 só se o usuário marcar que pretende fazê-lo. Sem o Dia 5, o ombro lateral fica em ~7 séries e o app deve mostrar isso como motivo para fazer o Dia 5. |
| Frequência | Cada músculo 2×/semana. |
| Intensidade | RIR 1–2 na maioria das séries (1–2 reps antes da falha). RIR 3 na readaptação e no deload. |
| Faixa de reps | Compostos 6–12; isoladores 10–20. |
| Descanso | Compostos 150 s; isoladores 90 s (editável). |
| Exercícios | Mantém os mesmos por 8–12 semanas. A troca só é sugerida após estagnação (§5). |

## 2. Dupla progressão (algoritmo)

Para cada exercício com faixa `[reps_min, reps_max]` e N séries:

1. Busca a última sessão em que o exercício foi feito (séries de trabalho).
2. Se **todas** as séries atingiram `reps_max` com a mesma carga → sugere **subir a carga**:
   - compostos de membros inferiores: +5 kg (ou +5%, o que for maior)
   - outros compostos: +2,5 kg
   - isoladores: +1 a 2 kg, ou o menor incremento disponível
   - e voltar a mirar `reps_min`.
3. Senão → mesma carga, buscando **+1 rep** na série mais fraca.
4. Se a carga caiu ou as reps caíram 2 sessões seguidas → mostra o alerta "fadiga? considere deload".

Função pura em `shared/rules/progression.ts`, com testes cobrindo esses 4 casos.

**PR:** maior carga com ≥ `reps_min` reps, OU maior 1RM estimado (Epley: `carga × (1 + reps/30)`) do exercício.

## 3. Semana-padrão (usuário 1)

| Dia | Tipo | Template |
|---|---|---|
| Segunda | treino | Superior A (força) |
| Terça | treino | Inferior A (quadríceps) |
| Quarta | cardio | Cardio 20–30 min (LISS) |
| Quinta | treino | Superior B (hipertrofia) |
| Sexta | treino | Inferior B (posterior/joelho) |
| Sábado | treino_ou_esporte | Dia 5, prioridade (opcional), OU futebol/vôlei |
| Domingo | descanso | — |

Os templates completos com séries e reps estão em `migrations/0002_seed_catalogo.sql`.

Nota para quem é alto: agachamento livre, hack, leg press e búlgaro são intercambiáveis para o quadríceps. Búlgaro e mesa flexora são prioridade para a saúde do joelho.

## 4. Calendário de fases (52 semanas, início 14/12/2026)

Blocos de 6 semanas de treino + 1 de deload. Os valores de kcal são o ponto de partida (o app soma `ajuste_kcal`).

| Semanas | Fase | kcal | Prot. | Gord. | Carb. | Séries | RIR | Cardio |
|---|---|---|---|---|---|---|---|---|
| 1–2 | Readaptação | 3.000 | 175 | 80 | 395 | **2 por exercício** | 3 | 2× 20–30' leve |
| 3–7 | Manutenção (bloco 1) | 3.000 | 175 | 80 | 395 | 100% | 1–2 | 2–3× |
| 8 | **Deload** | 3.000 | 175 | 80 | 395 | 50% | 3 | 2× leve |
| 9–14 | Bulking (bloco 2) | 3.300 | 180 | 85 | 455 | 100% | 1–2 | 2–3× (1 pode ser esporte) |
| 15 | **Deload** | 3.300 | 180 | 85 | 455 | 50% | 3 | 2× leve |
| 16–21 | Bulking (bloco 3) | 3.300 | 180 | 85 | 455 | 100% | 1–2 | 2–3× |
| 22 | **Deload** | 3.300 | 180 | 85 | 455 | 50% | 3 | 2× leve |
| 23–28 | **Mini-cut** (bloco 4) | 2.700 | 190 | 70 | 328 | 100% | 1–2 | 3–4× + 9.000 passos |
| 29 | **Deload** + transição | 3.100 | 180 | 80 | 415 | 50% | 3 | 2× leve |
| 30–35 | Bulking (bloco 5) | 3.300 | 180 | 85 | 455 | 100% | 1–2 | 2–3× |
| 36 | **Deload** | 3.300 | 180 | 85 | 455 | 50% | 3 | 2× leve |
| 37–42 | Bulking (bloco 6) | 3.300 | 180 | 85 | 455 | 100% | 1–2 | 2–3× |
| 43 | **Deload** | 3.300 | 180 | 85 | 455 | 50% | 3 | 2× leve |
| 44–49 | **Mini-cut** final | 2.700 | 190 | 70 | 328 | 100% | 1–2 | 3–4× + 9.000 passos |
| 50 | **Deload** | 3.100 | 180 | 80 | 415 | 50% | 3 | 2× leve |
| 51–52 | Reavaliação / manutenção | 3.100 | 180 | 80 | 415 | 100% | 1–2 | 2–3× |

Deload: metade das séries (arredondando para cima, mínimo 1), mesma carga ou 10% a menos, RIR 3. Treinar no deload conta normalmente para streak e checklist.

**Deload antecipado:** se o painel detectar fadiga (§7), oferece "antecipar deload para esta semana", e o calendário seguinte se desloca 1 semana.

**Mini-cut antecipado:** se a cintura subir ≥ 3 cm desde o início do bulking, ou o BF estimado passar de 16%, sugere iniciar o mini-cut.

## 5. Estagnação de exercício

Um exercício está **estagnado** se passar 3 semanas sem progresso (nem carga nem reps) enquanto a maioria dos outros progride. Ação sugerida: trocar por uma alternativa do catálogo (`exercicios.alternativas`).

## 6. Cardio

- LISS: caminhada inclinada, bike ou corrida leve, 20–30 min.
- Uma sessão por semana pode ser intensa: tiros ou esporte (futebol/vôlei conta como cardio).
- Fazer depois da musculação ou em outro dia.
- Mini-cut: 3–4 sessões + meta de passos de 9.000/dia.

## 7. Tabela de interpretação (painel de diagnóstico)

Calcula com dados das últimas 4 semanas: média de peso de 7 dias, cintura e tendência de força (percentual de exercícios com progresso).

| Condição | Diagnóstico | Ação sugerida |
|---|---|---|
| Força ↑ e cintura estável (±1 cm) e peso na faixa | Ganho de músculo ✅ | Manter |
| Força ↑ e cintura ↑ ≥ 2 cm, ou peso acima da faixa | Excesso de calorias | `ajuste_kcal −200` |
| Peso parado (< +0,05 kg/sem) no bulking e força estagnada | Falta comida | `ajuste_kcal +200` |
| Força ↓ 2+ sessões, ou checklist de sono < 50% na semana | Recuperação ruim | Antecipar deload |
| 1 exercício estagnado, resto progride | Exercício travado | Trocar exercício |
| Mini-cut: perda > 1 kg/semana | Corte agressivo demais | `ajuste_kcal +150` |

Função pura em `shared/rules/diagnosis.ts`. Sempre mostrar o "porquê" com os números.

## 8. Templates por número de dias (onboarding da esposa)

- **3 dias:** Full Body A / B / C.
- **4 dias:** Upper/Lower A/B (os mesmos do usuário 1, com cargas próprias).
- **5 dias:** Upper/Lower + dia de prioridade escolhido (glúteo/posterior ou ombro/costas).

Volume e regras iguais às do §1.

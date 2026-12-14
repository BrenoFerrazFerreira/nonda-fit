# 03 — Regras de dieta

> Valores nutricionais aproximados (base: Tabela TACO e rótulos médios). São pontos de partida e são ajustados pelo peso real. A UI deve mostrar o aviso "ajuste com um nutricionista se possível".

## 1. Gasto calórico (TDEE)

- TMB por **Mifflin-St Jeor**: homem `10·peso + 6,25·altura_cm − 5·idade + 5`; mulher `… − 161`.
- Fator de atividade padrão: 1,55 (treino de 4–5×/semana).
- Usuário 1: TMB ≈ 1.960 → TDEE ≈ 3.040 kcal.
- **TDEE adaptativo (etapa futura):** após 3 semanas de dados, estimar o TDEE real por `kcal_média_consumida − (Δmédia_peso_kg × 7.700 / dias)`. Mostrar só como sugestão.

## 2. Macros por fase

- Proteína: ~2 g/kg (mínimo 1,8 g/kg). No mini-cut, ~2,1–2,2 g/kg.
- Gordura: 0,8–1,0 g/kg (mínimo 0,7 g/kg no mini-cut).
- Carboidrato: o restante das calorias.
- Meta exibida = valor da fase + `user_settings.ajuste_kcal`. O ajuste entra/sai só do carboidrato.

| Fase | kcal | P | G | C |
|---|---|---|---|---|
| Readaptação / Manutenção | 3.000 | 175 | 80 | 395 |
| Bulking | 3.300 | 180 | 85 | 455 |
| Mini-cut | 2.700 | 190 | 70 | 328 |
| Transição / Reavaliação | 3.100 | 180 | 80 | 415 |
| Deload | mantém a fase do bloco em que está |

## 3. Cardápios base (usuário 1)

Os totais são calculados pelo app a partir da tabela `alimentos`; os números abaixo são aproximados.

### Bulking (~3.270 kcal · P ~205 · C ~410 · G ~84)
| Refeição | Itens |
|---|---|
| Café | 3 ovos (150 g) · aveia 80 g · leite integral 300 ml · banana 100 g |
| Almoço | arroz cozido 300 g · feijão 150 g · peito de frango grelhado 150 g · óleo 5 g · repolho 50 g + cenoura 50 g |
| Lanche | pão francês 2 un (100 g) · atum em lata 85 g · banana 100 g |
| Jantar | arroz cozido 300 g · feijão 150 g · patinho moído 120 g · óleo 5 g |
| Ceia | leite integral 300 ml · amendoim torrado 20 g |

### Manutenção / Readaptação (~3.010 kcal)
Igual ao bulking, mas com **arroz 200 g** no almoço e no jantar.

### Mini-cut (~2.660 kcal)
Igual à manutenção, mas com **arroz 150 g** no almoço e no jantar, **sem a banana do lanche** e **sem o amendoim da ceia**.

O desvio aceitável entre o cardápio e a meta é de ±5% em kcal. Fora disso, o app mostra um aviso no editor.

## 4. Grupos de troca

Cada alimento pertence a um `grupo`. A troca mantém o **macro principal do grupo**:

| Grupo | Macro de equivalência | Exemplos |
|---|---|---|
| proteina | proteína (g) | peito de frango, coxa/sobrecoxa, patinho, ovos, atum, sardinha, whey |
| carbo | carboidrato (g) | arroz, batata, macarrão, mandioca, pão francês, aveia |
| fruta | carboidrato (g) | banana e outras frutas cadastradas |
| laticinio | proteína (g) | leite, iogurte natural |
| gordura | gordura (g) | óleo, azeite, amendoim, pasta de amendoim |
| vegetal | livre (sem equivalência) | repolho, cenoura, etc. |

**Cálculo:** `qtd_nova_g = qtd_original_g × (macro_original_por_100g / macro_novo_por_100g)`, arredondado para 5 g. Mostrar também a diferença de kcal da troca ("+45 kcal"). Para alimentos com unidade (ovo, pão), também mostrar em unidades (`peso_unidade_g`).

Função pura em `shared/rules/substitution.ts`, com testes.

## 5. Proteína do dia

- Soma automática das refeições marcadas como feitas (considerando trocas do dia).
- Editável manualmente.
- O item "Proteína" do checklist é marcado se `proteína_do_dia ≥ meta_proteína × 0,9`.

## 6. Calculadora de compras

Dados: tabela `precos_alimentos` (por casa/household): alimento, mercado, preço (R$), quantidade da embalagem (g ou ml) e data.

1. **Custo-benefício (ranking)**, com o preço mais recente de cada alimento:
   - `R$ por 30 g de proteína = preço / (g_embalagem × proteína_100g / 100) × 30`
   - `R$ por 1.000 kcal = preço / (g_embalagem × kcal_100g / 100) × 1000`
   - Ordena e destaca o top 3 de cada grupo.
2. **Lista do mês:** para cada usuário, soma `quantidade_g × dias` dos itens do cardápio da fase atual (30 dias), soma os dois usuários e converte em embalagens (`ceil`) e custo total. Mostra o custo por pessoa e o total da casa.
3. **Simulador de troca:** escolher um alimento do cardápio e um substituto do mesmo grupo. Mostra a quantidade equivalente, a variação de kcal e a **economia mensal em R$**.
4. Histórico de preços por alimento (gráfico simples) para ver o que subiu.

Os preços começam vazios; o app pede para cadastrar no primeiro uso. Nada de preço inventado no seed.

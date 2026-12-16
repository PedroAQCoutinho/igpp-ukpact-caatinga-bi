# Inadimplência do crédito rural nos imóveis do CAR da Caatinga — Pronaf B × demais Pronaf × fora do Pronaf (2019–2024)

- **Para:** Relatório 2, seção 2.1.1.2 (componente financeiro). Tarefa: issue #7.
- **Rodado em:** 16/12/2026, `psql service=curupira` (só leitura, sem tabela temporária).
- **Bases:** `proj_ukpact_caatinga.car_20260901_caatinga` (2.478.646 imóveis) e Sicor `sicor_20261211`.
- **SQL:** `extract/10_inadimplencia_dominios.sql`, `extract/11_inadimplencia_dominios2.sql` (domínios e formato), `extract/12_inadimplencia_universo.sql` (universo por programa/subprograma), `extract/13_inadimplencia_tabelas.sql` (tabelas A e B). O SQL principal está transcrito no fim.
- Só números e critérios; sem interpretação.

## Aviso principal: operações sem registro em `sicor_saldos`

**81% das operações Pronaf B (2.438.378 de 3.013.747) não têm nenhuma linha em `sicor_saldos`.** Nos demais grupos isso é raro (0,8% no Pronaf demais, 0,6% fora do Pronaf). Essas operações entram no denominador como "sem inadimplência registrada", porque não há situação para elas. Por isso as tabelas trazem também a taxa **só entre operações (ou imóveis) com saldo**. O motivo da ausência não foi investigado (hipótese não verificada: o Sicor não informa saldos mensais de parte das operações de microcrédito).

## Tabela A — por operação (emitidas 2019–2024, ligadas a imóveis da Caatinga)

| Grupo | Operações | Inadimplentes ou em perda | Taxa (%) | Sem registro em saldos | Taxa entre as com saldo (%) | Valor contratado (R$) | Valor das inadimplentes ou em perda (R$) | % do valor |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pronaf B | 3.013.747 | 747 | 0,02 | 2.438.378 | 0,13 | 15.232.931.296 | 2.716.827 | 0,02 |
| Pronaf demais | 520.924 | 82.620 | 15,86 | 3.969 | 15,98 | 12.076.436.613 | 1.263.457.696 | 10,46 |
| Fora do Pronaf | 92.948 | 13.155 | 14,15 | 522 | 14,23 | 14.398.826.175 | 1.253.674.934 | 8,71 |
| **Total** | **3.627.619** | **96.522** | **2,66** | **2.442.869** | **8,15** | **41.708.194.085** | **2.519.849.457** | **6,04** |

Sensibilidade (mesmas operações; % sobre o total do grupo):

| Grupo | Inad./perda **ou em atraso** (pior situação) | % | Inad./perda **na última posição** | % |
| --- | ---: | ---: | ---: | ---: |
| Pronaf B | 5.337 | 0,18 | 697 | 0,02 |
| Pronaf demais | 134.684 | 25,85 | 61.663 | 11,84 |
| Fora do Pronaf | 28.052 | 30,18 | 7.868 | 8,46 |
| Total | 168.073 | 4,63 | 70.228 | 1,94 |

## Tabela B — por imóvel (imóveis com ao menos uma operação 2019–2024)

| Classe do imóvel | Imóveis | Com ao menos uma operação inadimplente ou em perda | Taxa (%) | Todas as operações sem registro em saldos | Taxa entre imóveis com saldo (%) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Só Pronaf B | 526.085 | 461 | 0,09 | 292.000 | 0,20 |
| Pronaf demais (inclui mistos com B) | 140.440 | 26.494 | 18,86 | 222 | 18,89 |
| Fora do Pronaf | 20.745 | 3.522 | 16,98 | 52 | 17,02 |
| **Total** | **687.270** | **30.477** | **4,43** | **292.274** | **7,72** |

- Dos 140.440 imóveis "Pronaf demais", **6.179** também têm operação fora do Pronaf (mistos Pronaf + fora).
- Sensibilidade por imóvel: com "em atraso" incluído, 3.140 (0,60%) / 46.586 (33,17%) / 7.629 (36,78%) / total 57.355 (8,35%); pela última posição, 426 (0,08%) / 19.338 (13,77%) / 2.179 (10,50%) / total 21.943 (3,19%).

## Comparação com a tabela de apoio

Tabela de apoio `pa_br_car20261001_apoio_mir_cmn` (Sicor 2019–2026, flags por imóvel): 811.402 imóveis com crédito, 26.957 inadimplentes ou em perda (3,3%); com Pronaf 790.063 / 24.446 (3,1%), sem Pronaf 21.339 / 2.511 (11,8%). Aqui (Sicor direto, emissão 2019–2024, pior situação): 687.270 imóveis com crédito, 30.477 inadimplentes ou em perda (4,4%); com Pronaf (só B + demais) 666.525 / 26.955 (4,0%), fora do Pronaf 20.745 / 3.522 (17,0%). Mesma ordem de grandeza; as diferenças de janela (2019–2026 × 2019–2024) e de critério (flags não documentadas × códigos abaixo) não foram decompostas.

## Critérios e códigos

### Passo 1 — domínios (`sicor_20261211`)

`situacaooperacao` (`codigo`, `descricao`), completo:

| Código | Descrição | Uso aqui |
| --- | --- | --- |
| 1 | Curso normal | regular |
| 2 | Em atraso | **não** conta (só na sensibilidade) |
| 3 | Prorrogada | regular |
| 4 | Renegociada Sem Nova Operação | regular |
| 5 | Renegociada Parcialmente Com Nova Operação | regular |
| 6 | Renegociada Totalmente Com Nova Operação | regular |
| 7 | Liquidada | regular |
| 8 | Desclassificada | regular |
| 9 | Baixada como Prejuízo | **perda** |
| 10 | Excluída | regular |
| 11 | Inscrita em Dívida Ativa da União | **inadimplente** |
| 12 | Inadimplente | **inadimplente** |
| 13 | Desclassificada Parcialmente | regular |

- **Inadimplente ou em perda = códigos 9, 11 e 12.** Interpretação conservadora: só situações que o domínio nomeia como inadimplência, dívida ativa ou prejuízo.
- **Dúvidas registradas:** (a) "Em atraso" (2) pode ser tratado como inadimplência em outros recortes, por isso aparece na sensibilidade. (b) A inclusão de "Dívida Ativa da União" (11) em "inadimplente" é inferência (dívida não paga transferida à União); pesa pouco (pior situação = 11 em 70 operações; também 70 na última posição). (c) Renegociadas (4–6) e prorrogadas (3) não contam como inadimplência.
- `programa`: Pronaf = **`0001`** ("PRONAF - PROGRAMA NACIONAL DE FORTALECIMENTO DA AGRICULTURA FAMILIAR").
- `subprogramas` do programa `0001`: 0001 Custeio, 0002 Mais Alimentos, 0003 Agroindústria, 0004 Floresta, 0005 Semiárido, 0006 Jovem, 0007 Cotas Partes, 0008 Agroecologia, 0009 Produtivo Orientado, 0052 Bioeconomia, 0053 Industrialização Agroind. Familiar, 0054 Reforma Agrária (PNCF, PNRA, PCRF), 0055 Reforma agrária (microcrédito) ENCERRADO, **0056 Microcrédito Produtivo Rural - Grupo B (MCR 10-13)**, 0057 Mulher, 0060 PRONAMP ENCERRADO, 1234 ABC+ Bioeconomia Silvicultura ENCERRADO, 9999 FGPP ENCERRADO.
- **Pronaf B = `cd_programa = '0001'` e `cd_subprograma = '0056'`.** O 0055 (microcrédito da reforma agrária) não é o Grupo B e ficou em "Pronaf demais" (273 operações no universo).

### Passo 2 — formato do CAR

`sicor_propriedades.cd_car` vem **sem hífen** (41 caracteres; valores sem CAR aparecem como `-1`). `car_20260901_caatinga.cod_imovel` vem com hífen (43 caracteres). Join: `sicor_propriedades.cd_car = replace(cod_imovel, '-', '')`.

### Passo 3 — universo

Operações de `sicor_operacao_basica_estado` com `dt_emissao` entre 2019-01-01 e 2024-12-31 e ao menos um vínculo em `sicor_propriedades` com imóvel da Caatinga. Há uma linha por (`ref_bacen`, `nu_ordem`) na tabela de operações (conferido no `12_…sql`). Uma operação ligada a vários imóveis conta uma vez na Tabela A e em cada imóvel na Tabela B; o valor não é rateado.

### Passo 4 — grupo da operação

Pronaf B (0001/0056) · Pronaf demais (0001, outro subprograma) · Fora do Pronaf (outro programa, inclusive 0999 "sem vínculo a programa" e 0050 Pronamp).

### Passo 5 — situação da operação

- **Escolha: pior situação registrada** em qualquer mês de `sicor_saldos`, com a ordem de gravidade 9 (prejuízo) > 11 (dívida ativa) > 12 (inadimplente) > 2 (em atraso) > demais.
- Sensibilidade: situação na **última posição** (maior `ano_base`, `mes_base`).
- Operações sem nenhuma linha em `sicor_saldos` contadas à parte (colunas "sem registro em saldos").

### Passo 7 — classe do imóvel

- **Só Pronaf B:** todas as operações do imóvel são Pronaf B.
- **Fora do Pronaf:** nenhuma operação Pronaf.
- **Pronaf demais (inclui mistos com B):** o resto, ou seja, ao menos uma operação Pronaf que não é B, ou Pronaf B misturado com fora do Pronaf.
- Imóvel inadimplente = ao menos uma operação com pior situação 9, 11 ou 12.

## SQL principal (`extract/13_inadimplencia_tabelas.sql`)

Rodado com `SET enable_nestloop = off` na sessão (sem isso, o plano com busca por índice em `sicor_saldos`, 710 mi linhas / 58 GB, passou de 60 min).

```sql
WITH car AS (
  SELECT DISTINCT replace(cod_imovel, '-', '') AS cd_car
  FROM proj_ukpact_caatinga.car_20260901_caatinga
), prop AS (
  SELECT DISTINCT p.cd_car, p.ref_bacen, p.nu_ordem
  FROM sicor_20261211.sicor_propriedades p JOIN car USING (cd_car)
), ops AS (
  SELECT o.ref_bacen, o.nu_ordem, o.vl_parc_credito AS vl,
         CASE WHEN o.cd_programa = '0001' AND o.cd_subprograma = '0056' THEN '1 Pronaf B'
              WHEN o.cd_programa = '0001' THEN '2 Pronaf demais'
              ELSE '3 Fora do Pronaf' END AS grupo
  FROM sicor_20261211.sicor_operacao_basica_estado o
  WHERE o.dt_emissao BETWEEN DATE '2019-01-01' AND DATE '2024-12-31'
    AND EXISTS (SELECT 1 FROM prop WHERE prop.ref_bacen = o.ref_bacen AND prop.nu_ordem = o.nu_ordem)
), sal AS (
  SELECT s.ref_bacen, s.nu_ordem,
         min(CASE s.cd_situacao_operacao WHEN '9' THEN 1 WHEN '11' THEN 2 WHEN '12' THEN 3
                                         WHEN '2' THEN 4 ELSE 9 END) AS pior,
         split_part(max(lpad((s.ano_base * 100 + s.mes_base)::text, 6, '0') || '|'
                        || s.cd_situacao_operacao), '|', 2) AS ultima
  FROM sicor_20261211.sicor_saldos s
  WHERE EXISTS (SELECT 1 FROM ops WHERE ops.ref_bacen = s.ref_bacen AND ops.nu_ordem = s.nu_ordem)
  GROUP BY 1, 2
), opc AS (
  SELECT ops.*, sal.pior, sal.ultima,
         (sal.ref_bacen IS NULL)                   AS sem_saldo,
         coalesce(sal.pior <= 3, false)            AS inad,
         coalesce(sal.pior <= 4, false)            AS inad_atr,
         coalesce(sal.ultima IN ('9','11','12'), false) AS inad_ult
  FROM ops LEFT JOIN sal USING (ref_bacen, nu_ordem)
), imv AS (
  SELECT prop.cd_car,
         bool_and(opc.grupo = '1 Pronaf B')        AS so_b,
         bool_or(opc.grupo <> '3 Fora do Pronaf')  AS tem_pronaf,
         bool_or(opc.grupo = '3 Fora do Pronaf')   AS tem_fora,
         bool_or(opc.inad) AS inad, bool_or(opc.inad_atr) AS inad_atr, bool_or(opc.inad_ult) AS inad_ult,
         bool_and(opc.sem_saldo) AS todas_sem_saldo
  FROM prop JOIN opc USING (ref_bacen, nu_ordem)
  GROUP BY 1
)
-- Tabela A (por operação), Tabela B (por imóvel) e conferências C/D: ver o arquivo completo
SELECT ...;
```

## Conferências (saídas C e D do SQL)

Pior situação por grupo (1 = prejuízo, 2 = dívida ativa, 3 = inadimplente, 4 = em atraso, 9 = demais):

| Grupo | 1 | 2 | 3 | 4 | 9 | sem saldo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pronaf B | 8 | 10 | 729 | 4.590 | 570.032 | 2.438.378 |
| Pronaf demais | 14.197 | 2 | 68.421 | 52.064 | 382.271 | 3.969 |
| Fora do Pronaf | 1.853 | 58 | 11.244 | 14.897 | 64.374 | 522 |

Situação na última posição (todas as operações): 1 = 946.123; 2 = 15.836; 3 = 21.060; 4 = 1.713; 5 = 61; 6 = 4.131; 7 = 124.645; 8 = 495; 9 = 15.222; 11 = 70; 12 = 54.936; 13 = 458; sem saldo = 2.442.869. O código 10 não aparece.

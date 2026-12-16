-- Issue #7, passos 3–7: inadimplência do crédito rural nos imóveis do CAR da Caatinga,
-- operações emitidas em 2019–2024, por grupo (Pronaf B / demais Pronaf / fora do Pronaf).
-- Só leitura; CTEs, sem tabela temporária. Saída: só agregados.
-- Rodar: psql service=curupira -c "SET enable_nestloop = off" -f extract/13_inadimplencia_tabelas.sql
--   (sem o SET o planejador faz ~3 mi de buscas por índice em sicor_saldos, 710 mi linhas / 58 GB,
--    e passou de 60 min; com hash join/varredura sequencial terminou em ~20 min em 16/12/2026)
--
-- Critérios:
--   join CAR: sicor_propriedades.cd_car (sem hífen) = replace(cod_imovel, '-', '')
--   grupo:    Pronaf B = cd_programa '0001' e cd_subprograma '0056' (Microcrédito Produtivo Rural - Grupo B);
--             demais Pronaf = cd_programa '0001' e outro subprograma; fora do Pronaf = outro programa
--   situação da operação = pior situação em qualquer mês de sicor_saldos; gravidade:
--             9 Baixada como Prejuízo > 11 Inscrita em Dívida Ativa da União > 12 Inadimplente
--             > 2 Em atraso > demais
--   inadimplente ou perda = pior situação em ('9','11','12'); 'Em atraso' (2) só como sensibilidade
--   também: situação na última posição (maior ano_base, mes_base) como sensibilidade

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
         -- situação no mês mais recente (agregado max sobre 'AAAAMM|cod', evita ordenar)
         split_part(max(lpad((s.ano_base * 100 + s.mes_base)::text, 6, '0') || '|'
                        || s.cd_situacao_operacao), '|', 2) AS ultima
  FROM sicor_20261211.sicor_saldos s
  WHERE EXISTS (SELECT 1 FROM ops WHERE ops.ref_bacen = s.ref_bacen AND ops.nu_ordem = s.nu_ordem)
  GROUP BY 1, 2
), opc AS (
  SELECT ops.*, sal.pior, sal.ultima,
         (sal.ref_bacen IS NULL)                   AS sem_saldo,
         coalesce(sal.pior <= 3, false)            AS inad,      -- pior em 9/11/12
         coalesce(sal.pior <= 4, false)            AS inad_atr,  -- idem + em atraso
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
-- Tabela A: por operação
SELECT 'A' AS tab, grupo AS classe,
       count(*)                                       AS n,
       count(*) FILTER (WHERE inad)                   AS n_inad,
       round(100.0 * count(*) FILTER (WHERE inad) / count(*), 2) AS taxa,
       round(sum(vl))                                 AS vl_contratado,
       round(sum(vl) FILTER (WHERE inad))             AS vl_inad,
       count(*) FILTER (WHERE sem_saldo)              AS n_sem_saldo,
       count(*) FILTER (WHERE inad_atr)               AS n_inad_atraso,
       count(*) FILTER (WHERE inad_ult)               AS n_inad_ultima
FROM opc GROUP BY ROLLUP (grupo)
UNION ALL
-- Tabela B: por imóvel
SELECT 'B', CASE WHEN so_b THEN '1 So Pronaf B'
                 WHEN tem_pronaf THEN '2 Pronaf demais (inclui mistos com B)'
                 ELSE '3 Fora do Pronaf' END,
       count(*), count(*) FILTER (WHERE inad),
       round(100.0 * count(*) FILTER (WHERE inad) / count(*), 2),
       count(*) FILTER (WHERE tem_pronaf AND tem_fora),  -- imóveis mistos Pronaf + fora
       NULL,
       count(*) FILTER (WHERE todas_sem_saldo),
       count(*) FILTER (WHERE inad_atr),
       count(*) FILTER (WHERE inad_ult)
FROM imv GROUP BY ROLLUP (2)
UNION ALL
-- Conferência: distribuição da pior situação por grupo (operações)
SELECT 'C', grupo || ' | pior=' || coalesce(pior::text, 'sem saldo'), count(*), NULL, NULL, NULL, NULL, NULL, NULL, NULL
FROM opc GROUP BY grupo, pior
UNION ALL
-- Conferência: códigos de situação presentes em sicor_saldos para essas operações
SELECT 'D', 'ultima=' || coalesce(ultima, 'sem saldo'), count(*), NULL, NULL, NULL, NULL, NULL, NULL, NULL
FROM opc GROUP BY ultima
ORDER BY 1, 2;

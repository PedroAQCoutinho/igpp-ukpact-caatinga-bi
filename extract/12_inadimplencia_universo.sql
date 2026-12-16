-- Issue #7, passo 3: tamanho do universo e códigos presentes. Só leitura.
SHOW statement_timeout;

-- Operações 2019–2024 ligadas a imóveis da Caatinga (cd_car sem hífen = cod_imovel sem hífen)
WITH car AS (
  SELECT DISTINCT replace(cod_imovel, '-', '') AS cd_car
  FROM proj_ukpact_caatinga.car_20260901_caatinga
), prop AS (
  SELECT DISTINCT p.ref_bacen, p.nu_ordem
  FROM sicor_20261211.sicor_propriedades p JOIN car USING (cd_car)
)
SELECT o.cd_programa, o.cd_subprograma,
       count(*) AS linhas,
       count(DISTINCT (o.ref_bacen, o.nu_ordem)) AS operacoes
FROM prop JOIN sicor_20261211.sicor_operacao_basica_estado o USING (ref_bacen, nu_ordem)
WHERE o.dt_emissao BETWEEN DATE '2019-01-01' AND DATE '2024-12-31'
GROUP BY 1, 2 ORDER BY operacoes DESC;

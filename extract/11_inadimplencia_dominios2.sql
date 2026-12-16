-- Issue #7, passos 1 e 2 (complemento). Só leitura.

-- Todos os subprogramas do Pronaf (programa 0001)
SELECT codigo_subprograma, descricao_subprograma, vl_taxa_juros
FROM sicor_20261211.subprogramas
WHERE codigo_programa = '0001'
ORDER BY 1;

-- Formato de cd_car: padrões (UF + hífen?) e tamanhos, sem listar valores
SELECT (cd_car LIKE '%-%') AS tem_hifen, length(cd_car) AS tam, count(*) AS n
FROM (SELECT cd_car FROM sicor_20261211.sicor_propriedades
      WHERE cd_car IS NOT NULL AND cd_car <> '-1' LIMIT 200000) s
GROUP BY 1, 2 ORDER BY n DESC LIMIT 10;

-- Formato de cod_imovel na Caatinga
SELECT (cod_imovel LIKE '%-%') AS tem_hifen, length(cod_imovel) AS tam, count(*) AS n
FROM proj_ukpact_caatinga.car_20260901_caatinga GROUP BY 1, 2;

-- Índices das tabelas do Sicor usadas
SELECT tablename, indexdef FROM pg_indexes
WHERE schemaname = 'sicor_20261211'
  AND tablename IN ('sicor_propriedades','sicor_saldos','sicor_operacao_basica_estado');

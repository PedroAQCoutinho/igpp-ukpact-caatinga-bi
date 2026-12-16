-- Issue #7, passos 1 e 2: domínios do Sicor e formato de cd_car. Só leitura.
-- Rodar: psql service=curupira -f extract/10_inadimplencia_dominios.sql

-- Colunas das tabelas usadas
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'sicor_20261211'
  AND table_name IN ('situacaooperacao','programa','subprogramas',
                     'sicor_propriedades','sicor_saldos','sicor_operacao_basica_estado')
ORDER BY table_name, ordinal_position;

-- Domínio de situação
SELECT * FROM sicor_20261211.situacaooperacao ORDER BY 1;

-- Programas (Pronaf)
SELECT * FROM sicor_20261211.programa ORDER BY 1;

-- Subprogramas ligados ao Pronaf / Grupo B / microcrédito
SELECT * FROM sicor_20261211.subprogramas
WHERE descricao_subprograma ILIKE '%pronaf%' OR descricao_subprograma ILIKE '%grupo b%'
   OR descricao_subprograma ILIKE '%microcr%' OR codigo_programa::text = '1'
ORDER BY 1;

-- Formato de cd_car (amostra de 5 valores, sem dados pessoais)
SELECT cd_car, length(cd_car) FROM sicor_20261211.sicor_propriedades
WHERE cd_car IS NOT NULL LIMIT 5;

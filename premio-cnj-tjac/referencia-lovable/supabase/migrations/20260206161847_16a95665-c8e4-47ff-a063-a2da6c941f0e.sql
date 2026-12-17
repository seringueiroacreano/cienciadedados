
-- Remover o valor 'sustentabilidade' do enum eixo_cnj
-- Primeiro, criar um novo enum sem 'sustentabilidade'
CREATE TYPE eixo_cnj_new AS ENUM ('governanca', 'produtividade', 'transparencia', 'tecnologia');

-- Alterar as colunas para usar o novo tipo
ALTER TABLE acoes ALTER COLUMN eixo TYPE eixo_cnj_new USING eixo::text::eixo_cnj_new;
ALTER TABLE indicadores ALTER COLUMN eixo TYPE eixo_cnj_new USING eixo::text::eixo_cnj_new;

-- Remover o tipo antigo e renomear o novo
DROP TYPE eixo_cnj;
ALTER TYPE eixo_cnj_new RENAME TO eixo_cnj;

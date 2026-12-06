# RPA do Prêmio de Qualidade TJAC 2026

A RPA abre o relatório público do Power BI com Playwright, lê a página **Unidades Judiciárias** e percorre as opções do filtro **Grau**. A tabela inclui pontuação, metas e os respectivos pontos por unidade. A RPA também exporta a lista da página **Lotações** em um CSV separado.

## Instalação

Requer Python 3.10 ou superior e acesso ao relatório público.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m playwright install chromium
```

No Windows, use `.venv\Scripts\Activate.ps1` no PowerShell. Em Linux, se faltarem bibliotecas para o navegador, consulte `python -m playwright install --with-deps chromium`.

## Execução

```bash
python extrair.py
python extrair.py --somente-lotacoes
python extrair.py --grau G1 --grau JE
python extrair.py --grau TR --unidade "1ª Turma Recursal" --saida saidas
```

Sem `--grau`, a RPA descobre as opções no painel. Na versão verificada, elas são G1, G2, JE e TR. Use `--visivel` para acompanhar a janela ou `--chromium` para indicar um Chromium já instalado.

## Arquivos gerados

Cada execução concluída cria uma pasta com data e hora UTC.

- `unidades_judiciarias.csv` contém as linhas ordenadas por Grau e Unidade Judiciária. Usa ponto e vírgula, UTF-8 com BOM e preserva a representação exibida pelo painel, incluindo percentuais e “Deduzido”.
- `pontuacao.csv` e `classificacao.csv` registram os valores dos dois gráficos, por Grau e Unidade Judiciária. A coluna Proporção usa a escala do gráfico, em que `1` equivale a 100%.
- `indicadores.csv` contém uma linha por indicador e unidade, com Grau, Unidade Judiciária, Indicador, Situação, Resultado, Pontos obtidos e Pontos possíveis. Os valores vêm do tooltip **Acompanhamento dos Indicadores** do gráfico de pontuação. A situação **Deduzido** preserva a exclusão informada pelo painel e deixa resultado e pontos vazios. Um indicador com resultado pode ter zero ponto obtido. A quantidade e a lista de indicadores seguem o tooltip de cada unidade. Quando o tooltip exibe uma pontuação arredondada, o CSV de indicadores preserva esse valor e a tabela de unidades mantém o valor detalhado exibido na grade.
- `lotacoes.csv` contém Matrícula, Servidor, Unidade Judiciária e Meses de Permanência, na ordem da lista do Power BI. A exportação é integral e independente dos filtros da página Unidades Judiciárias. Use `--somente-lotacoes` para gerar apenas essa lista.
- `manifesto.json` registra o endereço de origem, a data e hora da coleta, a atualização informada pelo painel, os filtros e a contagem de linhas por grau.

O Power BI virtualiza linhas e colunas. O script percorre a grade nos dois eixos e valida a presença de todas as células esperadas antes de gravar os arquivos. A RPA abre o tooltip de cada unidade e confere os subtotais exibidos de indicadores com resultado e deduzidos. Repetições equivalentes do mesmo indicador na mesma unidade são consolidadas antes da soma. Se houver valores conflitantes para o mesmo indicador, a coleta termina com erro. A soma dos pontos é comparada com o gráfico e com a coluna Pontos Obtidos da tabela do Power BI. Uma coleta incompleta termina com erro. Alterações de layout ou nos controles do Power BI podem exigir atualização dos seletores.

A tabela preserva células vazias. Quando um selo for exibido apenas como imagem, consulte a categoria em `classificacao.csv`.

## Painel web

Os filtros de Grau, Unidade Judiciária e Classificação valem para todo o painel, inclusive para o card, a tabela e as exportações de Lotações. O seletor de unidade na seção Lotações espelha o filtro geral. A correspondência entre os nomes da tabela de metas e os da lista de lotações está em `web/unidades-lotacoes.json`. A lotação compartilhada da Secretaria das Turmas Recursais tem uma opção própria. Para atualizar o download, substitua `web/lotacoes.csv` pelo arquivo gerado pela RPA e registre o total e a data da mesma coleta em `web/lotacoes-resumo.json`. O importador inclui a lista de Lotações e o detalhamento de indicadores na coleta do Supabase.

O [Painel de Qualidade TJAC 2026](https://seringueiroacreano.github.io/cienciadedados/rpa-tjac/web/) é publicado pelo GitHub Pages a partir de `rpa-tjac/web/`. Ele usa a coleta mais recente entre o Supabase e a cópia validada no repositório.

Para enviar uma nova coleta, configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente do importador. Execute a partir da pasta `rpa-tjac`:

```bash
python importar.py /caminho/da/coleta --supabase
```

Nas seções Metas e indicadores e Lotações, o botão **Baixar PDF** usa a seleção atual de cada tabela. Para gerar a versão geral, deixe os filtros da seção em todas as unidades. O PDF de metas inclui o detalhamento dos tooltips e, quando há várias unidades, resumo e índice clicável. O PDF de lotações traz a lista da seleção com cabeçalhos repetidos a cada página. Ambos usam A4 e reservam espaço para o papel timbrado. Imprima em tamanho real (100%).

O botão **Baixar XLS** aplica os mesmos filtros dos demais downloads. Os arquivos são planilhas Excel BIFF8 com áreas de impressão A4, margens para papel timbrado e cabeçalhos repetidos nas folhas. Para imprimir o relatório geral inteiro, selecione **Imprimir toda a pasta de trabalho** no Excel.

A cada nova publicação, gere `web/dados.json` e as planilhas `web/xls/` a partir da mesma pasta de coleta. Atualize também `web/lotacoes.csv` e `web/lotacoes-resumo.json` com o CSV e os metadados dessa coleta. O índice XLS vincula cada seleção à revisão dos dados em exibição.

```bash
python importar.py /caminho/da/coleta --json web/dados.json
python gerar_xls.py /caminho/da/coleta --destino web/xls
```

O workflow **Sincronizar Qualidade TJAC no Supabase** envia e confere o snapshot quando `web/dados.json` muda na branch `main`. Ele usa o secret existente `SUPABASE_SERVICE_KEY`.

O importador inclui os indicadores detalhados em novas coletas do Supabase. Para coletas anteriores, o painel usa os indicadores da cópia embarcada quando a pontuação por unidade coincide.

A definição da tabela e da política de leitura está em `supabase.sql`. O frontend usa apenas a chave publicável, em `web/supabase.json`.

# Bonificação do Prêmio TJAC de Qualidade · SEGEP

Base de conferência para a edição de 2026. A tabela pública de resultados do RPA fornece a pontuação, a classificação e a proposta de lotações. A aba Oficiais de Justiça do Power BI fornece a grade de participantes. A futura interface segue o painel TJAC, com verde-petróleo `#006E73` e azul-marinho `#0B2543`.

## Instalação no Supabase do TJAC

Execute `migracao.sql` no SQL Editor do projeto `nktvgbzwhqslrgoefmxx` com uma conta administradora. O esquema `segep_bonificacao` permanece fora dos esquemas expostos pela API. A única função pública de importação é executável pelo papel `service_role`. Administradores podem habilitar leitura SQL para contas Supabase Auth da SEGEP cadastrando seus UUIDs em `segep_bonificacao.membros`. O cadastro e a confirmação do vencedor cabem à SEGEP em sessão administrativa autorizada. Os dados da simulação são restritos e ficam fora do GitHub Pages e de artefatos públicos.

Após aplicar a migração, use o workflow manual **Importar simulação SEGEP no Supabase** na branch main. Ele usa o segredo `SUPABASE_SERVICE_KEY` já configurado no repositório. Uma reimportação de conteúdo idêntico devolve o mesmo identificador. Uma coleta distinta cria uma versão para conferência.

## Execução local

A partir da raiz do repositório, com Playwright e Chromium instalados:

```sh
mkdir -p segep-bonificacao/saidas
python segep-bonificacao/extrair_oficiais.py segep-bonificacao/saidas/oficiais.csv
python segep-bonificacao/preparar.py --oficiais segep-bonificacao/saidas/oficiais.csv --saida segep-bonificacao/saidas/simulacao.json
```

Por padrão o simulador consulta o último snapshot publicado no Supabase. Use `--snapshot` para reproduzir uma coleta arquivada e `--publicar` com a variável privada `SUPABASE_SERVICE_ROLE_KEY` para gravar após a migração.

## Regra da simulação

A Portaria nº 5.030/2026 fixa R$ 100 mil para Excelência, R$ 70 mil para Diamante e R$ 50 mil para Ouro. O cálculo provisório inclui G1, G2, JE e TR para conferência. A habilitação para pagamento depende da validação formal dos arts. 1º e 2º e da Portaria nº 1.961/2026. A Secretaria das Turmas Recursais tem vínculo compartilhado e entra nas pendências. Matrículas repetidas na mesma unidade contam uma vez. Matrículas vinculadas a mais de uma unidade premiada aparecem para conferência, pois o total rateado é uma simulação por unidade. O prêmio individual de R$ 10 mil fica pendente de confirmação do vencedor. Esta base serve à conferência e à simulação.


## Conferência por unidade e por servidor

Na prévia pública, **Rateio por unidade** lista os totais fictícios por unidade, gabinete, juizado e turma. A seleção abre as parcelas e os botões CSV, XLS e PDF. Os dados reais podem ser exportados no ambiente restrito a partir do JSON gerado por `preparar.py`:

```sh
python -m pip install xlwt==1.3.0 reportlab
python segep-bonificacao/relatorios_unidade.py /caminho/simulacao-restrita.json /caminho/rateios-restritos.zip
```

O ZIP traz um índice e três formatos para cada unidade. Mantenha o pacote sob acesso restrito. A soma das parcelas é validada antes da exportação. Vínculos em múltiplas unidades premiadas aparecem sinalizados e a situação de pagamento permanece provisória.

### Área restrita

A página `web/restrito.html` consulta a coleta mais recente pelo RPC de leitura
`public.segep_painel_restrito()`. Aplique `painel_restrito.sql` após `migracao.sql`.
A página aceita contas existentes no Supabase Auth com e-mail e senha. Um
administrador da SEGEP habilita exclusivamente as contas autorizadas na
tabela `segep_bonificacao.membros`, com o UUID do Auth e `ativo = true`.
A função verifica o vínculo ativo em cada consulta; os dados nominais são
entregues pelo Supabase após essa validação. A sessão fica em memória e é
encerrada ao recarregar a página.

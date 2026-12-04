# Robô IRASP (SNA e CNIEP)

Atualiza todo dia, às **7h no horário do Acre**, os componentes automáticos do IRASP
(Prêmio TJAC de Qualidade 2026, Portaria PRESI nº 1.961/2026, Anexo IV, item 6) no painel Power BI.

| Componente | Fonte consultada | Regra |
|---|---|---|
| SNA a: reavaliação de acolhimento | Painel Metabase da COGER (ranking por unidade) | ≥ 98% = 20; 90% a 97,99% = 10 |
| SNA b.1: adoção pelo cadastro | Painel Metabase da COGER | ≥ 80% = 10 |
| SNA b.2: destituição do poder familiar | Painel Metabase da COGER | ≥ 80% = 10 |
| SNA c: grupo étnico-racial | Painel Metabase da COGER | > 90% = 10 |
| CNIEP: inspeções em estabelecimentos penais | API de dados abertos do CNIEP/CNJ (Geopresídios) | (IPr + IFPr/2) ÷ (meses × estabelecimentos) × 30; mês sem inspeção zera |

Além do IRASP, o robô acompanha as **inspeções do Prêmio CNJ de Qualidade** no nível do Tribunal
(seção [Prêmio CNJ: inspeções](#prêmio-cnj-inspeções-cniep-e-cniups)).

SNA d.1 (GTI), d.2 (SFA) e CNIUPS **não** são automáticos: o robô copia esses valores da
apuração manual de base (`AP01`, em `config.json`).

## Como funciona

1. O GitHub Actions (`.github/workflows/irasp-diario.yml`) roda `python -m robo_irasp`.
2. O robô gera CSV com os mesmos cabeçalhos das tabelas da planilha e publica na ramificação
   **`dados-irasp`**, pasta `irasp/` (a última carga) e `historico/AAAA-MM-DD/` (uma por dia).
3. O painel Power BI lê esses CSV, junta com a planilha do SharePoint e cria a apuração **AUTO**:
   a apuração base com os componentes automáticos trocados pelos valores do dia.
   A planilha do SharePoint não é alterada.
4. Se o GitHub ou uma fonte falhar, o painel continua com a última carga publicada.

Arquivos publicados: `apuracoes.csv`, `pontuacao.csv`, `situacao.csv`, `sintese.csv`,
`memoria_sna.csv` (percentual de cada unidade), `memoria_cniep.csv` (matriz estabelecimento × mês)
e `status.json` (alertas do dia, como estabelecimento novo ou mês sem inspeção).

## Rodar à mão

```bash
cd robo-irasp
python -m unittest discover -s testes -t .   # testa as regras, sem internet
python -m robo_irasp saida                    # coleta e grava os CSV em ./saida
```

No GitHub: aba **Actions** › *Robô IRASP (SNA e CNIEP)* › **Run workflow**.

## Ligar o painel ao robô (uma vez)

1. Rode `python robo-irasp/powerbi/aplicar_no_modelo.py CAMINHO/IRASP_TJAC.SemanticModel/model.bim`
   (ou use o `model.bim` já ajustado que acompanha a entrega).
2. Abra o `.pbip` no Power BI Desktop, **Atualizar**. Na primeira vez, o Desktop pede acesso a
   `https://raw.githubusercontent.com`: escolha **Anônimo**, nível de privacidade **Público**.
3. Publique. No serviço, em *Credenciais da fonte de dados*, a fonte Web fica **Anônimo / Público**
   (o SharePoint continua OAuth2 / Organizacional). Agende a atualização para **7h30** (Rio Branco),
   depois do robô.
4. Para desligar o robô sem mexer no modelo: parâmetro `Robo_Ativo` = `false`.

## O que ajustar em `config.json`

- `sna.unidades`: nome da unidade no Metabase → Código MPM. Unidade nova aparece como alerta.
- `cniep.estabelecimentos`: estabelecimentos de cada vara criminal/execução penal.
- `cniep.fora_do_calculo`: estabelecimentos do AC ignorados (hoje, as duas unidades do Exército,
  sem nenhuma inspeção registrada).
- `cniep.divisor`: `"meses_fechados"` (padrão) ou `12` (leitura literal da fórmula).
- `cniep.dias_tolerancia`: dias após o fim do mês para ele contar (padrão 10).

## Cuidados

- O Metabase mostra o **retrato do dia**, não o fechamento do período. A apuração AUTO serve para
  acompanhamento; a apuração oficial continua sendo lançada na planilha.
- Uma unidade só conta no SNA se aparece no ranking do painel (tem acervo). Por isso o teto de
  uma unidade pode mudar de um dia para o outro.
- Se a COGER mudar o painel (novo card ou nova coluna), a coleta do SNA falha e gera um erro no
  Actions; o CNIEP segue sendo publicado.

## Prêmio CNJ: inspeções (CNIEP e CNIUPS)

Monitora os itens do Prêmio CNJ de Qualidade (edição 2027, período 1º/9/2026 a 30/6/2027) com as regras
do Anexo e os critérios que o CNJ aplicou no recurso do Prêmio 2026 (art. 16, § 6º).

| Item | Fonte | Regra |
|---|---|---|
| CNIEP, art. 9º, XXV, a (30 pts) | API de dados abertos do CNIEP, todo dia | (IPr + IFPr/2) ÷ ID, mensal, envio até o dia 5; ≥ 95% = 30; ≥ 85% = 15; mês sem inspeção zera (`regra_zero`) |
| CNIUPS, art. 9º, IX, a, meio fechado (20 pts) | Exportação do CNIUPS em `entradas/cniups` | mesma fórmula, bimestral, envio até o dia 10; ≥ 95% = 20; ≥ 85% = 10 |
| CNIUPS, art. 9º, IX, b, meio aberto (10 pts) | Exportação do CNIUPS em `entradas/cniups` | média dos % de municípios inspecionados nos 2 semestres; ≥ 50% = 4; ≥ 70% = 6; ≥ 90% = 10 |

O que o cálculo considera (igual ao reprocessamento do CNJ em 2026):
- um registro por estabelecimento e período, o mais favorável;
- a inspeção vale no ciclo escolhido no lançamento, não pela data da visita;
- prazo pela data de envio no horário de Brasília; fim de semana passa para o dia útil seguinte e
  dezembro vence depois do recesso (20/1), como o CNJ aceitou em 2026;
- envio depois da data-limite de extração não conta nem como fora do prazo;
- percentual sem arredondamento para as faixas.

O teste `testes/test_premio_cnj.py` reproduz o resultado oficial do CNIEP no Prêmio 2026
(8 estabelecimentos, 96 meses, 92 no prazo, 1 fora do prazo, 3 sem inspeção, 0 ponto).

Arquivos publicados: `premio_resumo.csv` (um item por linha), `premio_matriz.csv` (estabelecimento ×
período) e `premio_alertas.csv` (lacunas, envios pendentes e prazos).

### Atualizar o CNIUPS (o CNJ exige login, o robô não consegue baixar sozinho)

1. No CNIUPS, exporte **Relatório de Inspeções** (meio fechado) e **Relatório de Programas do Meio
   Aberto**, com todos os períodos.
2. Converta para CSV enxuto (tira telefone, e-mail, capacidade e ocupação, porque o repositório é público):
   ```bash
   cd robo-irasp
   python -m robo_irasp.cniups_enxuto "C:\...\Painel de Inspeções\CNIUPS" entradas/cniups
   ```
3. Envie `entradas/cniups/cniups_fechado.csv` e `cniups_aberto.csv` para o GitHub (Add file › Upload files,
   na pasta `robo-irasp/entradas/cniups`). O robô usa a versão nova na execução seguinte.

A exportação do CNIUPS não traz a data de finalização. Por isso a inspeção finalizada conta como
"no prazo"; se souber de uma fora do prazo, registre em `config.json` > `premio_cnj` >
`cniups_fechado` > `fora_do_prazo`.

### Ligar ao painel (uma vez)

Feche o Power BI Desktop e rode `python robo-irasp/powerbi/aplicar_premio_cnj.py "PASTA_DO_IRASP_TJAC"`
(a pasta que tem o `.pbip`). O script cria 3 tabelas, 22 medidas e as páginas **Prêmio CNJ · Inspeções**
e **Prêmio CNJ · Matriz**, sem mexer no que já existe. Funciona com o modelo em TMDL ou em `model.bim`.

### Nova edição do prêmio

Troque em `config.json` > `premio_cnj` as datas (`inicio`, `fim`, `data_limite`, `semestres`), as faixas
e a `regra_zero`, conforme o Anexo da nova Portaria.

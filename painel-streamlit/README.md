# Painel Streamlit — Prêmio CNJ de Qualidade (TJAC)

Primeiro painel do repositório em **Streamlit**, o mesmo framework que o CNJ usa nos
painéis públicos do Prêmio CNJ de Qualidade. Tudo em Python puro: sem HTML, sem JavaScript.

Usa os **dados reais** das fichas avaliativas do TJAC (2024, 2025 e 2026) e os requisitos
de 2027, que já estão em `../premio-cnj-tjac/dados/`.

## Como rodar

```bash
cd painel-streamlit
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
streamlit run app.py               # abre em http://localhost:8501
pytest                             # roda os testes da camada de dados
```

## O que o painel responde

| Página | Pergunta gerencial | Recurso do Streamlit que você aprende |
|---|---|---|
| Visão geral | Como o TJAC evoluiu no Prêmio? | `st.metric`, `st.columns`, `st.plotly_chart`, `st.expander` |
| Eixos: antes e depois | Qual eixo avançou, qual recuou? | `st.selectbox`, `st.stop`, gráfico de inclinação |
| Onde perdemos pontos | Onde estão os pontos que ficaram na mesa? | `st.sidebar`, `st.multiselect`, `st.slider`, `st.text_input`, `column_config` |
| Simulador 2027 | Quanto faremos se mantivermos o desempenho? | `st.data_editor`, `st.session_state`, `st.button`, `st.rerun` |
| Metodologia e fontes | De onde vêm os números? | `st.markdown` |

## Estrutura

```
painel-streamlit/
├── app.py                 # ponto de entrada e menu (st.navigation)
├── paginas/               # uma página por arquivo; só exibição
│   ├── _cache.py          # leitura com @st.cache_data
│   ├── inicio.py
│   ├── eixos.py
│   ├── requisitos.py
│   ├── simulador_2027.py
│   └── sobre.py
├── painel/                # lógica reaproveitável, sem Streamlit
│   ├── dados.py           # leitura e limpeza (testada)
│   ├── graficos.py        # gráficos Plotly
│   └── formatos.py        # números no padrão brasileiro
├── tests/test_dados.py    # confere a soma dos itens com a ficha oficial
├── exercicios/            # trilha de estudo
└── .streamlit/config.toml # tema
```

**Regra de arquitetura:** páginas só exibem, `painel/` só calcula. Assim a lógica pode
ser testada com `pytest` sem abrir o navegador, e reaproveitada em notebooks.

## Os 3 conceitos que destravam o Streamlit

1. **O script roda de cima a baixo a cada clique.** Cada interação reexecuta a página
   inteira. Por isso existe o `@st.cache_data`: sem ele, os arquivos seriam relidos a cada clique.
2. **Widget devolve valor.** `ano = st.selectbox(...)` já é o valor escolhido. Não há
   *callbacks* obrigatórios.
3. **`st.session_state` guarda o que precisa sobreviver entre reexecuções.** É o caso das
   edições feitas no simulador.

## Decisões de método (importante para uma RAE)

- Comparações entre edições usam **% de cumprimento**, porque o máximo muda a cada portaria.
- Crescimento é medido em **pontos percentuais (p.p.)**.
- Requisitos **não** são pareados entre edições: a numeração dos incisos muda entre portarias.
- O simulador **não** indica selo, porque as faixas de pontuação dos selos não estão nos dados.

## Próximos passos

Veja `exercicios/TRILHA.md`. Para publicar, o caminho mais simples é o
[Streamlit Community Cloud](https://streamlit.io/cloud), que lê direto do GitHub. Antes de
publicar, confirme com a instituição se os dados podem ficar públicos.

## Versão web (sem servidor)

`web/construir.py` gera em `web/dist/` uma versão que roda o próprio Streamlit dentro
do navegador, com o [stlite](https://github.com/whitphx/stlite) (Python via WebAssembly).
Os arquivos `.py` e os JSON são copiados sem alteração.

```bash
python web/construir.py
cd web/dist && python -m http.server 8000   # abra http://localhost:8000
```

Detalhes da hospedagem no claude.ai, que só serve alguns tipos de arquivo:
- `.py`, `.toml` e `.json` vão com extensão `.txt` (dentro do navegador voltam ao nome original);
- os pacotes que o stlite buscaria no PyPI (plotly e mais três) vão em base64 e são
  descompactados direto na pasta de pacotes do Python;
- um pequeno script no `web/modelo.html` troca URLs `data:` por `blob:`, que a página aceita.

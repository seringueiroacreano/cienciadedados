import streamlit as st

from painel import formatos, graficos
from paginas import _cache

st.title("Prêmio CNJ de Qualidade — TJAC")
st.caption("Resultado oficial das fichas avaliativas, edições 2024 a 2026.")

resumo = _cache.resumo()
atual, anterior = resumo.iloc[-1], resumo.iloc[-2]

# --- KPIs: o que o gestor precisa saber em 5 segundos ---
c1, c2, c3 = st.columns(3)
c1.metric(f"Selo {atual['edicao']}", atual["selo"], f"{anterior['selo']} em {anterior['edicao']}", delta_color="off")
c2.metric(
    "Pontuação",
    formatos.numero(atual["pontuacao"], 2),
    f"{formatos.numero(atual['pontuacao'] - anterior['pontuacao'], 2)} pts vs. {anterior['edicao']}",
)
c3.metric(
    "Cumprimento",
    formatos.percentual(atual["cumprimento"], 2),
    f"{formatos.numero((atual['cumprimento'] - anterior['cumprimento']) * 100, 1)} p.p.",
)
st.caption(
    f"Máximo possível em {atual['edicao']}: {formatos.numero(atual['maximo'])} pontos. "
    "O máximo muda a cada portaria; por isso comparamos edições pelo % de cumprimento, não por pontos absolutos."
)

st.subheader("Trajetória do cumprimento")
st.plotly_chart(graficos.evolucao_total(resumo), width="stretch")

with st.expander("Ver tabela de origem"):
    tabela = resumo.assign(
        pontuacao=resumo["pontuacao"].map(lambda v: formatos.numero(v, 2)),
        maximo=resumo["maximo"].map(formatos.numero),
        cumprimento=resumo["cumprimento"].map(lambda v: formatos.percentual(v, 2)),
    )
    st.dataframe(tabela, hide_index=True, width="stretch")

import streamlit as st

from painel import dados, formatos
from paginas import _cache

st.title("Simulador da edição 2027")
st.caption(dados.fonte_2027())

req = _cache.requisitos_2027()
por_eixo = dados.resumo_por_eixo(_cache.itens())
base_2026 = por_eixo[por_eixo["edicao"] == "2026"].set_index("eixo")["cumprimento"]

st.markdown(
    "Edite a coluna **Expectativa (%)** com o cumprimento que a unidade responsável espera "
    "alcançar em cada requisito. O ponto de partida é o **% do eixo em 2026**: uma hipótese "
    "de \"manter o desempenho\", não uma previsão."
)

if "simulacao" not in st.session_state:
    tabela = req[["eixo", "artigo_inciso", "alinea", "maximo"]].copy()
    tabela["expectativa"] = tabela["eixo"].map(base_2026).astype(float).mul(100).round(0)
    tabela["requisito"] = req["requisito"]  # por último: é a coluna mais larga
    st.session_state.simulacao = tabela

if st.button("Restaurar hipótese inicial"):
    del st.session_state["simulacao"]
    st.rerun()

editado = st.data_editor(
    st.session_state.simulacao,
    hide_index=True,
    width="stretch",
    disabled=["eixo", "artigo_inciso", "alinea", "requisito", "maximo"],
    column_config={
        "artigo_inciso": "Dispositivo",
        "alinea": "Alínea",
        "maximo": st.column_config.NumberColumn("Máximo", format="%.0f"),
        "expectativa": st.column_config.NumberColumn("Expectativa (%)", min_value=0, max_value=100, step=5),
    },
    key="editor_2027",
)

projecao = (editado["maximo"] * editado["expectativa"] / 100).sum()
maximo = editado["maximo"].sum()
resultado_2026 = _cache.resumo().set_index("edicao").loc["2026"]

c1, c2, c3 = st.columns(3)
c1.metric("Pontuação projetada", formatos.numero(projecao, 1))
c2.metric("Máximo 2027", formatos.numero(maximo))
c3.metric(
    "Cumprimento projetado",
    formatos.percentual(projecao / maximo),
    f"{formatos.numero((projecao / maximo - resultado_2026['cumprimento']) * 100, 1)} p.p. vs. 2026",
)

st.subheader("Projeção por eixo")
resumo_eixo = (
    editado.assign(projetado=editado["maximo"] * editado["expectativa"] / 100)
    .groupby("eixo", observed=True)[["projetado", "maximo"]]
    .sum()
)
resumo_eixo["cumprimento"] = (resumo_eixo["projetado"] / resumo_eixo["maximo"]).map(formatos.percentual)
st.dataframe(resumo_eixo, width="stretch")

st.info(
    "Os limites de pontuação de cada selo não estão nos dados deste repositório; "
    "por isso o simulador não indica qual selo a projeção alcançaria. "
    "Consulte a portaria da edição antes de usar a projeção em uma RAE."
)

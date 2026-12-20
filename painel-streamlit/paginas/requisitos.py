import streamlit as st

from painel import dados, formatos, graficos
from paginas import _cache

st.title("Onde perdemos pontos")
st.caption("Os requisitos com mais pontos não obtidos são os candidatos naturais a plano de ação.")

itens = _cache.itens()

with st.sidebar:
    st.header("Filtros")
    edicao = st.radio("Edição", dados.EDICOES, index=len(dados.EDICOES) - 1, horizontal=True)
    eixos = st.multiselect("Eixos", dados.ORDEM_EIXOS, default=dados.ORDEM_EIXOS)
    qtd = st.slider("Quantos requisitos mostrar", 5, 20, 10)

filtrado = itens[(itens["edicao"] == edicao) & (itens["eixo"].isin(eixos)) & itens["aplicavel"]]

if filtrado.empty:
    st.info("Nenhum item com os filtros escolhidos.")
    st.stop()

# Somamos as alíneas de cada requisito para ver o requisito inteiro
por_requisito = (
    filtrado.groupby(["eixo", "artigo_inciso", "requisito"], observed=True)[["maximo", "pontuacao", "perdidos"]]
    .sum()
    .reset_index()
)
por_requisito["rotulo"] = por_requisito["artigo_inciso"] + " — " + por_requisito["requisito"].str.slice(0, 55)

total_perdido = por_requisito["perdidos"].sum()
top = por_requisito.nlargest(qtd, "perdidos")
top = top[top["perdidos"] > 0]
participacao = top["perdidos"].sum() / total_perdido if total_perdido else 0

st.metric("Pontos não obtidos (filtro atual)", formatos.numero(total_perdido, 2))
st.markdown(
    f"Os **{len(top)} requisitos** abaixo concentram **{formatos.percentual(participacao)}** dos pontos não obtidos."
)
st.plotly_chart(graficos.pontos_perdidos(top), width="stretch")

st.subheader("O que o CNJ disse em cada item")
busca = st.text_input("Buscar no requisito ou no comentário", placeholder="ex.: DataJud, transparência, conciliação")
detalhe = filtrado
if busca:
    termo = busca.lower()
    detalhe = detalhe[
        detalhe["requisito"].str.lower().str.contains(termo, regex=False)
        | detalhe["comentario"].str.lower().str.contains(termo, regex=False)
    ]

st.dataframe(
    detalhe[["eixo", "artigo_inciso", "alinea", "requisito", "maximo", "pontuacao", "perdidos", "comentario"]],
    hide_index=True,
    width="stretch",
    column_config={
        "artigo_inciso": "Dispositivo",
        "alinea": "Alínea",
        "maximo": st.column_config.NumberColumn("Máximo", format="%.0f"),
        "pontuacao": st.column_config.NumberColumn("Obtido", format="%.2f"),
        "perdidos": st.column_config.ProgressColumn(
            "Não obtido", format="%.0f", min_value=0, max_value=float(filtrado["maximo"].max())
        ),
        "comentario": st.column_config.TextColumn("Comentário do CNJ", width="large"),
    },
)

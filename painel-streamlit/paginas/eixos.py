import streamlit as st

from painel import dados, formatos, graficos
from paginas import _cache

st.title("Eixos: quem avançou e quem recuou")

por_eixo = dados.resumo_por_eixo(_cache.itens())

c1, c2 = st.columns(2)
inicio = c1.selectbox("Edição inicial", dados.EDICOES, index=0)
fim = c2.selectbox("Edição final", dados.EDICOES, index=len(dados.EDICOES) - 1)

if inicio >= fim:
    st.warning("Escolha uma edição final posterior à inicial.")
    st.stop()

st.plotly_chart(graficos.antes_depois_eixos(por_eixo, inicio, fim), width="stretch")
st.caption(
    "Variação em pontos percentuais (p.p.) do % de cumprimento de cada eixo. "
    "Em vermelho, o eixo de maior variação, para cima ou para baixo."
)

st.subheader("Detalhe por eixo")
tabela = por_eixo[por_eixo["edicao"].isin([inicio, fim])].copy()
tabela["pontuacao"] = tabela["pontuacao"].map(lambda v: formatos.numero(v, 2))
tabela["maximo"] = tabela["maximo"].map(formatos.numero)
tabela["cumprimento"] = tabela["cumprimento"].map(formatos.percentual)
st.dataframe(tabela, hide_index=True, width="stretch")

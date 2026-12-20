"""Ponto de entrada do painel.

Rode com:  streamlit run app.py
Cada página é um arquivo em paginas/. A navegação é declarada aqui (st.navigation),
o que deixa a ordem e os títulos explícitos num só lugar.
"""
import streamlit as st

st.set_page_config(
    page_title="Prêmio CNJ de Qualidade — TJAC",
    page_icon="⚖️",
    layout="wide",
)

paginas = {
    "Painel": [
        st.Page("paginas/inicio.py", title="Visão geral", icon="🏠", default=True),
        st.Page("paginas/eixos.py", title="Eixos: antes e depois", icon="📈"),
        st.Page("paginas/requisitos.py", title="Onde perdemos pontos", icon="🔎"),
    ],
    "Planejamento": [
        st.Page("paginas/simulador_2027.py", title="Simulador 2027", icon="🎯"),
    ],
    "Sobre": [
        st.Page("paginas/sobre.py", title="Metodologia e fontes", icon="📚"),
    ],
}

st.navigation(paginas).run()

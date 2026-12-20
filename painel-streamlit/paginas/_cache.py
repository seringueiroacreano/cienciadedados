"""Leitura com cache: o Streamlit reexecuta o script a cada clique,
então guardamos os dados em memória para não reler os arquivos toda vez."""
import streamlit as st

from painel import dados


@st.cache_data
def resumo():
    return dados.carregar_resumo()


@st.cache_data
def itens():
    return dados.carregar_itens()


@st.cache_data
def requisitos_2027():
    return dados.carregar_requisitos_2027()

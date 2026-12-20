"""Testes da camada de dados. Rode com:  pytest"""
import pytest

from painel import dados


@pytest.fixture(scope="module")
def itens():
    return dados.carregar_itens()


def test_tres_edicoes():
    assert dados.carregar_resumo()["edicao"].tolist() == ["2024", "2025", "2026"]


@pytest.mark.parametrize("edicao", dados.EDICOES)
def test_soma_dos_itens_confere_com_a_ficha(itens, edicao):
    """Se a extração perder ou duplicar um item, este teste falha."""
    resumo = dados.carregar_resumo().set_index("edicao").loc[edicao]
    da_edicao = itens[itens["edicao"] == edicao]
    assert da_edicao["pontuacao"].sum() == pytest.approx(resumo["pontuacao"])
    assert da_edicao["maximo"].sum() == pytest.approx(resumo["maximo"])


def test_nenhum_item_com_pontuacao_acima_do_maximo(itens):
    assert (itens["pontuacao"] <= itens["maximo"]).all()


def test_eixos_conhecidos(itens):
    assert itens["eixo"].notna().all()


def test_cumprimento_por_eixo_entre_0_e_1(itens):
    por_eixo = dados.resumo_por_eixo(itens)
    assert por_eixo["cumprimento"].between(0, 1).all()


def test_maximo_2027():
    assert dados.carregar_requisitos_2027()["maximo"].sum() == pytest.approx(2425)

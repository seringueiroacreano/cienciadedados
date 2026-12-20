"""Camada de dados do painel.

Regra de ouro: as páginas NUNCA leem arquivos diretamente.
Toda leitura e limpeza acontece aqui, em funções puras e testáveis.

Fonte: fichas avaliativas oficiais do Prêmio CNJ de Qualidade já extraídas
em ../premio-cnj-tjac/dados (uma única fonte de verdade no repositório).
"""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

# Pasta com os JSON das fichas (relativa a este arquivo, funciona de qualquer diretório)
PASTA_DADOS = Path(__file__).resolve().parents[2] / "premio-cnj-tjac" / "dados"

EDICOES = ["2024", "2025", "2026"]
ORDEM_EIXOS = ["Governança", "Produtividade", "Transparência", "Dados e Tecnologia"]


def _ler_json(nome: str) -> dict:
    with open(PASTA_DADOS / nome, encoding="utf-8") as arq:
        return json.load(arq)


def carregar_resumo() -> pd.DataFrame:
    """Uma linha por edição: selo, pontuação, máximo e % de cumprimento."""
    linhas = []
    for edicao in EDICOES:
        ficha = _ler_json(f"ficha-avaliativa-tjac-{edicao}.json")
        linhas.append(
            {
                "edicao": edicao,
                "selo": ficha["premiacao"],
                "pontuacao": float(ficha["pontuacao"]),
                "maximo": float(ficha["maximo"]),
            }
        )
    df = pd.DataFrame(linhas)
    # Calculamos o % a partir dos números, em vez de confiar no texto "84,29%"
    df["cumprimento"] = df["pontuacao"] / df["maximo"]
    return df


def carregar_itens() -> pd.DataFrame:
    """Todos os itens (requisitos/alíneas) das três edições, em formato 'tidy'.

    Colunas: edicao, eixo, artigo_inciso, requisito, alinea, maximo,
    pontuacao, perdidos, aplicavel, comentario.
    """
    partes = []
    for edicao in EDICOES:
        ficha = _ler_json(f"ficha-avaliativa-tjac-{edicao}.json")
        df = pd.DataFrame(ficha["itens"])
        df.insert(0, "edicao", edicao)
        partes.append(df)

    itens = pd.concat(partes, ignore_index=True)
    itens["maximo"] = itens["maximo"].astype(float)
    itens["pontuacao"] = itens["pontuacao"].astype(float)
    # Pontos que ficaram na mesa: a pergunta gerencial mais útil da ficha
    itens["perdidos"] = itens["maximo"] - itens["pontuacao"]
    # Itens "N/A" têm máximo 0 e não entram no denominador
    itens["aplicavel"] = itens["maximo"] > 0
    itens["alinea"] = itens["alinea"].fillna("")
    itens["comentario"] = itens["comentario"].fillna("").str.strip()
    itens["eixo"] = pd.Categorical(itens["eixo"], categories=ORDEM_EIXOS, ordered=True)
    return itens.drop(columns=["atingido"])


def resumo_por_eixo(itens: pd.DataFrame) -> pd.DataFrame:
    """Pontuação, máximo e % por edição e eixo."""
    df = (
        itens.groupby(["edicao", "eixo"], observed=True)[["pontuacao", "maximo"]]
        .sum()
        .reset_index()
    )
    df["cumprimento"] = df["pontuacao"] / df["maximo"]
    return df


def carregar_requisitos_2027() -> pd.DataFrame:
    """Requisitos da edição 2027 (Portaria CNJ 471/2025, Anexos V a VIII)."""
    dados = _ler_json("requisitos-2027.json")
    df = pd.DataFrame(dados["itens"])
    df["maximo"] = df["maximo"].astype(float)
    df["alinea"] = df["alinea"].fillna("")
    df["eixo"] = pd.Categorical(df["eixo"], categories=ORDEM_EIXOS, ordered=True)
    return df


def fonte_2027() -> str:
    return _ler_json("requisitos-2027.json")["fonte"]

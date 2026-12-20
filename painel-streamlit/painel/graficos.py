"""Gráficos do painel (Plotly).

Princípio de storytelling usado em todo o painel:
o contraste (cor forte) fica reservado para a MENSAGEM principal;
o restante vai em cinza, e cada série é identificada por rótulo direto,
para que a cor não seja a única forma de leitura.
"""
from __future__ import annotations

import pandas as pd
import plotly.graph_objects as go

DESTAQUE = "#C0392B"   # vermelho: a mudança que importa
FOCO = "#1F4E79"       # azul institucional
CONTEXTO = "#B0B7C3"   # cinza: séries de contexto


def _layout_limpo(fig: go.Figure, altura: int = 380) -> go.Figure:
    fig.update_layout(
        height=altura,
        margin=dict(l=10, r=10, t=30, b=10),
        plot_bgcolor="white",
        showlegend=False,
        font=dict(size=13),
    )
    fig.update_yaxes(showgrid=True, gridcolor="#EEF1F5", zeroline=False)
    fig.update_xaxes(showgrid=False)
    return fig


def evolucao_total(resumo: pd.DataFrame) -> go.Figure:
    """Linha do % de cumprimento por edição, com o selo como rótulo."""
    fig = go.Figure(
        go.Scatter(
            x=resumo["edicao"],
            y=resumo["cumprimento"] * 100,
            mode="lines+markers+text",
            line=dict(color=FOCO, width=3),
            marker=dict(size=10),
            text=[f"{c:.1%}".replace(".", ",") + f"<br>{s}" for c, s in zip(resumo["cumprimento"], resumo["selo"])],
            textposition="top center",
            hovertemplate="Edição %{x}<br>%{y:.2f}% do máximo<extra></extra>",
        )
    )
    fig.update_yaxes(title="% da pontuação máxima", range=[70, 95], ticksuffix="%")
    fig.update_xaxes(type="category")
    return _layout_limpo(fig)


def _afastar_rotulos(valores: list[float], distancia: float) -> list[float]:
    """Reposiciona rótulos para que fiquem a pelo menos `distancia` um do outro."""
    ordem = sorted(range(len(valores)), key=lambda i: valores[i])
    posicoes = list(valores)
    for anterior, atual in zip(ordem, ordem[1:]):
        if posicoes[atual] - posicoes[anterior] < distancia:
            posicoes[atual] = posicoes[anterior] + distancia
    return posicoes


def antes_depois_eixos(por_eixo: pd.DataFrame, inicio: str, fim: str) -> go.Figure:
    """Slope chart: % de cumprimento por eixo entre duas edições.

    'Crescimento' = diferença em PONTOS PERCENTUAIS (p.p.) do % de cumprimento,
    porque o máximo de cada eixo muda entre portarias (pontos absolutos não são comparáveis).
    O eixo de maior variação (positiva ou negativa) recebe o destaque.
    """
    base = por_eixo[por_eixo["edicao"].isin([inicio, fim])]
    largo = base.pivot(index="eixo", columns="edicao", values="cumprimento").dropna()
    largo["variacao_pp"] = (largo[fim] - largo[inicio]) * 100
    eixo_destaque = largo["variacao_pp"].abs().idxmax()

    fig = go.Figure()
    finais = (largo[fim] * 100).tolist()
    amplitude = max(finais + (largo[inicio] * 100).tolist()) - min(finais + (largo[inicio] * 100).tolist())
    posicoes_rotulo = _afastar_rotulos(finais, distancia=max(amplitude * 0.07, 1.5))
    for (eixo, linha), y_rotulo in zip(largo.iterrows(), posicoes_rotulo):
        cor = DESTAQUE if eixo == eixo_destaque else CONTEXTO
        largura = 4 if eixo == eixo_destaque else 2
        sinal = "+" if linha["variacao_pp"] >= 0 else ""
        fig.add_trace(
            go.Scatter(
                x=[inicio, fim],
                y=[linha[inicio] * 100, linha[fim] * 100],
                mode="lines+markers",
                line=dict(color=cor, width=largura),
                marker=dict(size=9, color=cor),
                hovertemplate=f"{eixo}<br>%{{x}}: %{{y:.1f}}%<extra></extra>",
            )
        )
        variacao = f"{sinal}{linha['variacao_pp']:.1f}".replace(".", ",")
        # x=1 é a posição da 2ª categoria; "2026" seria lido como número
        fig.add_annotation(
            x=1, y=y_rotulo, text=f"{eixo} ({variacao} p.p.)", showarrow=False,
            xanchor="left", xshift=12, font=dict(color=cor, size=13),
        )
    fig.update_xaxes(type="category", range=[-0.2, 1.9])
    fig.update_yaxes(title="% da pontuação máxima do eixo", ticksuffix="%")
    return _layout_limpo(fig, altura=420)


def pontos_perdidos(top: pd.DataFrame) -> go.Figure:
    """Barras horizontais: requisitos com mais pontos não obtidos."""
    top = top.sort_values("perdidos")
    # Destaca o(s) maior(es) valor(es); empates recebem o mesmo destaque
    cores = [DESTAQUE if v == top["perdidos"].max() else FOCO for v in top["perdidos"]]
    fig = go.Figure(
        go.Bar(
            x=top["perdidos"],
            y=top["rotulo"],
            orientation="h",
            marker_color=cores,
            text=top["perdidos"].map(lambda v: f"{v:,.0f}".replace(",", ".")),
            textposition="outside",
            hovertemplate="%{y}<br>%{x:.1f} pontos não obtidos<extra></extra>",
        )
    )
    fig.update_xaxes(title="Pontos não obtidos", showgrid=True, gridcolor="#EEF1F5")
    return _layout_limpo(fig, altura=max(300, 38 * len(top)))

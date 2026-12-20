"""Formatação de números no padrão brasileiro (1.937,79 e 84,3%)."""


def numero(valor: float, casas: int = 0) -> str:
    texto = f"{valor:,.{casas}f}"
    return texto.replace(",", "X").replace(".", ",").replace("X", ".")


def percentual(fracao: float, casas: int = 1) -> str:
    return numero(fracao * 100, casas) + "%"

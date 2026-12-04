"""Converte as exportações do CNIUPS (xlsx) em CSV enxutos para o robô.

Uso (no seu computador, dentro da pasta robo-irasp):
    python -m robo_irasp.cniups_enxuto "C:\\...\\Painel de Inspeções\\CNIUPS" entradas/cniups

Lê todas as planilhas da pasta (inclusive subpastas Meio Aberto e Meio Fechado) e grava:
    cniups_fechado.csv   Situação, Nome Estabelecimento, Cidade, Referência Última Inspeção
    cniups_aberto.csv    Situação da inspeção, Cidade, Secretaria, Referência última inspeção
Ficam de fora telefone, e-mail, capacidade e ocupação, que o cálculo não usa (o repositório é público).
"""
import csv
import glob
import os
import sys

from .premio_cnj import ler_tabela, referencia_bimestre, referencia_semestre

CAMPOS_FECHADO = ["Situação", "Nome Estabelecimento", "Cidade", "Referência Última Inspeção"]
CAMPOS_ABERTO = ["Situação da inspeção", "Cidade", "Secretaria", "Referência última inspeção"]


def converter(origem, destino):
    fechado, aberto = set(), set()
    for caminho in glob.glob(os.path.join(origem, "**", "*.xlsx"), recursive=True):
        for l in ler_tabela(caminho):
            if l.get("Nome Estabelecimento") and referencia_bimestre(l.get("Referência Última Inspeção")):
                fechado.add(tuple(l.get(c) or "" for c in CAMPOS_FECHADO))
            elif l.get("Cidade") and "Secretaria" in l and referencia_semestre(l.get("Referência última inspeção")):
                aberto.add(tuple(l.get(c) or "" for c in CAMPOS_ABERTO))
    os.makedirs(destino, exist_ok=True)
    for nome, campos, linhas in [("cniups_fechado.csv", CAMPOS_FECHADO, fechado),
                                 ("cniups_aberto.csv", CAMPOS_ABERTO, aberto)]:
        with open(os.path.join(destino, nome), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(campos)
            w.writerows(sorted(linhas, key=lambda l: (l[-1], l[1])))
    print(f"{len(fechado)} inspeções do meio fechado e {len(aberto)} do meio aberto gravadas em {destino}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    converter(sys.argv[1], sys.argv[2])

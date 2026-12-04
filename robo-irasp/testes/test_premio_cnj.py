"""Regras do Prêmio CNJ (inspeções). Sem internet: usa a cópia da API do CNIEP de 04/12/2026
e as exportações enxutas do CNIUPS em entradas/cniups."""
import copy
import datetime as dt
import json
import os
import unittest

from robo_irasp import premio_cnj as p

AQUI = os.path.dirname(__file__)
with open(os.path.join(AQUI, "..", "config.json"), encoding="utf-8") as f:
    CFG = json.load(f)["premio_cnj"]
with open(os.path.join(AQUI, "dados", "cniep_ac_2026-12-04.json"), encoding="utf-8") as f:
    CNIEP = json.load(f)
CNIUPS = p.carregar_cniups(os.path.join(AQUI, "..", "entradas", "cniups"))


class TestPrazos(unittest.TestCase):
    def test_dia_util_e_recesso(self):
        # 5/10/2025 foi domingo: prazo passa para segunda, 6/10
        self.assertEqual(p.prazo_do_periodo(dt.date(2025, 9, 30), 5), dt.date(2025, 10, 6))
        # dezembro vence depois do recesso forense
        self.assertEqual(p.prazo_do_periodo(dt.date(2025, 12, 31), 5), dt.date(2026, 1, 20))
        # 5/12/2026 é sábado
        self.assertEqual(p.prazo_do_periodo(dt.date(2026, 11, 30), 5), dt.date(2026, 12, 7))
        self.assertEqual(p.prazo_do_periodo(dt.date(2026, 12, 31), 10, recesso=False), dt.date(2027, 1, 11))

    def test_faixas_sem_arredondar(self):
        f = CFG["cniep"]["faixas"]
        self.assertEqual(p.pontuar_faixas(95.0, f), 30)
        self.assertEqual(p.pontuar_faixas(94.999, f), 15)  # 94,999% não vira 95%
        self.assertEqual(p.pontuar_faixas(84.99, f), 0)


class TestCNIEPPremio2026(unittest.TestCase):
    """Reproduz o reprocessamento do CNJ no recurso do Prêmio 2026 (art. 9º, XXV, a):
    8 estabelecimentos, 96 meses, 92 no prazo, 1 fora do prazo, 3 sem inspeção, 0 ponto."""

    def test_resultado_oficial(self):
        cfg = copy.deepcopy(CFG["cniep"])
        cfg.update(inicio="2025-09", fim="2026-08", data_limite="2026-09-05")
        _, r, alertas = p.calcular_cniep(cfg, CNIEP, dt.date(2026, 10, 1))
        self.assertEqual((r["Universo"], r["ID exigível"], r["IPr"], r["IFPr"], r["Sem inspeção"]), (8, 96, 92, 1, 3))
        self.assertEqual(r["Pontos (situação atual)"], 0)
        self.assertEqual(r["Regra zero acionada"], "Sim")
        self.assertAlmostEqual(r["Cumprimento (%)"], 96.3542, places=3)
        # a inspeção de ago/2026 da Moacir Prado foi enviada depois da data-limite
        self.assertTrue(any("depois da data-limite" in a["Mensagem"] for a in alertas))


class TestCNIEPPremio2027(unittest.TestCase):
    def test_retrato_de_04_12_2026(self):
        m, r, alertas = p.calcular_cniep(CFG["cniep"], CNIEP, dt.date(2026, 12, 4))
        self.assertEqual((r["ID exigível"], r["IPr"], r["Sem inspeção"]), (16, 16, 0))
        self.assertEqual(r["Aguardando envio"], 4)  # as 4 unidades de Rio Branco, novembro
        self.assertEqual(r["Próximo prazo"], "2026-12-07")
        nov = [l for l in m if l["Período"] == "nov/2026"]
        self.assertEqual(sum(l["Situação"] == p.AGUARDANDO for l in nov), 4)
        self.assertEqual(sum(l["Situação"] == p.NO_PRAZO for l in nov), 4)
        self.assertEqual(len(m), 8 * 10)

    def test_regra_zero_no_futuro(self):
        # sem nenhum envio novo, em 8/12 as 4 lacunas de novembro zeram o item
        _, r, _ = p.calcular_cniep(CFG["cniep"], CNIEP, dt.date(2026, 12, 8))
        self.assertEqual(r["Sem inspeção"], 4)
        self.assertEqual(r["Pontos (situação atual)"], 0)


class TestCNIUPS(unittest.TestCase):
    def test_fechado_premio_2026(self):
        """Recurso 2026: 8 unidades, 48 bimestres, nenhum sem inspeção (a exportação não
        mostra os 2 fora do prazo, que vêm de config)."""
        cfg = copy.deepcopy(CFG["cniups_fechado"])
        cfg.update(inicio="2025-5", fim="2026-4")
        _, r, _ = p.calcular_cniups_fechado(cfg, CNIUPS, dt.date(2026, 10, 1))
        self.assertEqual((r["Universo"], r["ID exigível"], r["Sem inspeção"]), (8, 48, 0))

    def test_fechado_2027(self):
        _, r, _ = p.calcular_cniups_fechado(CFG["cniups_fechado"], CNIUPS, dt.date(2026, 12, 4))
        self.assertEqual((r["ID exigível"], r["IPr"], r["Aguardando envio"]), (8, 8, 0))
        self.assertEqual(r["Pontos (situação atual)"], 20)

    def test_aberto(self):
        cfg = copy.deepcopy(CFG["cniups_aberto"])
        cfg["semestres"] = [[2025, 2], [2026, 1]]
        _, r, _ = p.calcular_cniups_aberto(cfg, CNIUPS, dt.date(2026, 8, 1))
        self.assertEqual(r["Cumprimento (%)"], 100.0)
        self.assertEqual(r["Pontos (situação atual)"], 10)
        _, r, alertas = p.calcular_cniups_aberto(CFG["cniups_aberto"], CNIUPS, dt.date(2026, 12, 4))
        self.assertIsNone(r["Cumprimento (%)"])  # 2º sem/2026 ainda não venceu
        self.assertEqual(r["Próximo prazo"], "2027-01-11")
        self.assertEqual(len(alertas), 1)


if __name__ == "__main__":
    unittest.main()

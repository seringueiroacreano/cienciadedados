import streamlit as st

st.title("Metodologia e fontes")

st.markdown(
    """
### Fontes
- **Fichas avaliativas do TJAC** (edições 2024, 2025 e 2026), extraídas para JSON em
  `premio-cnj-tjac/dados/`. A soma item a item confere com a pontuação total de cada ficha
  (verificado nos testes automatizados).
- **Requisitos 2027**: Portaria Presidência CNJ nº 471/2025, Anexos V a VIII
  (incluídos pela Portaria nº 554/2026).
- O selo de 2024 e 2025 vem da planilha consolidada de conferência, não da ficha.

### Decisões de método
- **Comparação entre edições pelo % de cumprimento.** O máximo de cada eixo muda a cada
  portaria; comparar pontos absolutos distorce a leitura.
- **Crescimento = pontos percentuais (p.p.)** do % de cumprimento.
- **Itens "N/A"** (máximo zero) ficam fora do denominador.
- **Requisitos não são pareados entre edições** neste painel: a numeração dos incisos muda
  entre portarias, e um pareamento por nome exige conferência manual.

### Limitações
- Dados de uma única unidade (TJAC); não há comparação com outros tribunais.
- O simulador 2027 é uma ferramenta de conversa, não de previsão.
"""
)

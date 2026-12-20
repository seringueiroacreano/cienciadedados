# Trilha de estudo — do 2º período ao painel institucional

Cada exercício mexe em um arquivo e ensina um recurso. Faça na ordem e rode
`streamlit run app.py` depois de cada um. Use `pytest` sempre que mexer em `painel/`.

## Nível 1 — Ler e modificar (1 a 2 horas)

1. **Mude o tema.** Em `.streamlit/config.toml`, troque `primaryColor`. Recarregue a página.
2. **Novo KPI.** Em `paginas/inicio.py`, acrescente uma 4ª coluna com o total de itens
   avaliados na edição (`len(itens[itens.edicao == "2026"])`).
3. **Texto de abertura.** Escreva, com `st.markdown`, uma frase-síntese no topo da Visão geral.
   Ela deve dizer a mensagem principal, não descrever o gráfico.

## Nível 2 — Interatividade (meio dia)

4. **Filtro de eixo na Visão geral.** Use `st.segmented_control` para mostrar a trajetória
   de um eixo específico (dica: `dados.resumo_por_eixo`).
5. **Download.** Na página "Onde perdemos pontos", adicione `st.download_button` para baixar
   a tabela filtrada em CSV.
6. **Teste novo.** Em `tests/test_dados.py`, escreva um teste garantindo que nenhum eixo
   tenha máximo zero.

## Nível 3 — Análise (1 a 2 dias)

7. **Transparência em 2025.** O eixo caiu de 100% (2024) para 28,6% (2025) e voltou a 85,7%
   (2026). Use a busca da página "Onde perdemos pontos" e leia os comentários do CNJ.
   O que explica a queda? Registre a resposta na página "Metodologia e fontes".
8. **Pareamento de requisitos entre edições.** Monte uma tabela de correspondência
   2024 ↔ 2025 ↔ 2026 por nome do requisito. Faça a conferência manual: a numeração
   dos incisos muda entre portarias.
9. **Unidade responsável.** Acrescente a coluna "unidade responsável" e um filtro por unidade.
   É o primeiro passo para usar o painel em uma Reunião de Análise da Estratégia.

## Nível 4 — Integração com o repositório

10. **DataJud.** Crie `paginas/datajud.py` usando `../datajud/client.py` para exibir casos
    novos e baixados. Guarde a chave em `.streamlit/secrets.toml` (nunca no código) e leia
    com `st.secrets`.

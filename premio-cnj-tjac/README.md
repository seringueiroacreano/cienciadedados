# Sistema de Planos de Ação do Prêmio CNJ de Qualidade no TJAC

Migração do sistema original (Lovable + Supabase) para **Google Apps Script**. O banco de dados fica numa Planilha Google e os arquivos ficam no Google Drive, tudo na conta institucional do administrador. O layout original foi mantido. As únicas alterações visuais foram a nova marca, o seletor de edição e a tela de troca de senha.

## Visão geral

| Camada | Original | Nesta versão |
|---|---|---|
| Interface | React + Vite (Lovable) | A mesma interface, compilada num único `Index.html` servido pelo `HtmlService` |
| Banco de dados | Supabase (PostgreSQL) | Planilha Google, com uma aba por tabela (`Db.gs`) |
| Arquivos | Supabase Storage | Pasta no Google Drive, organizada por repositório e edição (`Storage.gs`) |
| Login | Supabase Auth, Google e Apple | E-mail **@tjac.jus.br** e senha própria (`Auth.gs`) |
| Funções | Edge Functions | `Funcoes.gs` (usuários, alertas, convites, IA opcional) |

A interface conversa com o servidor por um adaptador compatível com `supabase-js` (`frontend/src/integrations/supabase/client.ts`). Esse adaptador chama `google.script.run.api(...)`, e todas as regras de permissão são aplicadas **no servidor** (`Api.gs`).

## Acesso e perfis

- O login aceita somente contas `@tjac.jus.br`. Toda conta nova recebe a **senha inicial 1234**, e a troca é **obrigatória no primeiro acesso**: mínimo de 8 caracteres, com letras e números.
- **Proteção da senha padrão:** no primeiro acesso, o sistema confere se a conta Google conectada no navegador é a da própria pessoa. Isso impede que um colega entre na conta de outro usando o 1234. A verificação é configurável em `system_settings → seguranca`.
- Depois de 5 senhas erradas, o acesso fica bloqueado por 15 minutos. A sessão expira após 6 horas sem uso.
- **Avaliador**, o perfil de todos os usuários:
  - pode **incluir** ações, evidências, indicadores, observações e anexos;
  - pode **preencher campos vazios**;
  - **não pode alterar** dados já registrados, excluir registros nem validar evidências.
- **Administrador** (`josue.silva@tjac.jus.br`) faz todas as alterações de fundo. Somente ele cria administradores, muda perfis e redefine senhas. Ele não pode ser rebaixado nem removido.
- Toda inclusão, alteração, exclusão, envio de arquivo e login fica registrada na aba interna `_auditoria`.

## Edições (memória)

| Edição | Situação | Conteúdo | Fonte |
|---|---|---|---|
| 2024 | Memória | Resultado do TJAC: **Ouro, 1.719 de 2.109 pontos (81,51%)**, em 94 itens | Ficha Avaliativa 2024 (Portaria CNJ 353/2023). Total conferido com o "Resultado Final" oficial. Selo conforme a planilha consolidada de conferência. |
| 2025 | Memória | Resultado do TJAC: **Ouro, 1.937,79 de 2.299 pontos (84,29%)**, em 93 itens | Ficha Avaliativa 2025. Soma item a item, coerente com os 84,3% da capa. Selo conforme a planilha consolidada de conferência. |
| 2026 | Memória | Resultado do TJAC: **Diamante, 2.085 de 2.375 pontos (87,79%)**, em 96 itens | Ficha Avaliativa 2026. Totais por eixo conferidos com a ficha. |
| 2027 | **Vigente** | 56 requisitos, valendo **2.425 pontos** possíveis | Portaria Presidência CNJ nº 471/2025, Anexos V a VIII (incluídos pela Portaria nº 554/2026) |

Os itens de memória trazem, para cada requisito, a pontuação máxima, a pontuação obtida, o percentual e o comentário do CNJ. Na planilha do Dashboard Detalhado, isso aparece na coluna "Valor" (passe o mouse para ver o comentário). Os dados extraídos estão em `dados/`, e os scripts que os geram em `frontend/scripts/`:

- `extrair-ficha.py` lê a ficha de 2026;
- `extrair-fichas-antigas.py` lê as fichas de 2024 e 2025;
- `extrair-portaria-2027.py` lê os anexos da portaria;
- `gerar-semente.mjs` gera `apps-script/SementesOficiais.gs`.

**Unidades responsáveis em 2024 e 2025:** foram atribuídas pela semelhança do nome do requisito com 2026, e não pelo número do inciso, porque a numeração muda entre portarias. Requisitos que deixaram de existir (Centro de Inteligência, Balcão Virtual, BNMP etc.) aparecem como "Não mapeado".

**Requisitos 2027:** em relação à portaria de 2026 (2.400 pontos possíveis), mudam dois incisos, e o total vai a 2.425:

- **10 VIII:** é um requisito novo, sobre celeridade nas ações de direito assistencial (20 pontos).
- **10 XII:** as ações ambientais passam de 40 para 45 pontos.

O 9º X (Participação Feminina) já valia 45 pontos em 2026. Na ficha do TJAC, as alíneas a), b) e d) foram consideradas "não se aplica", e por isso o máximo aplicável caiu para 20. Essa é a diferença entre os 2.400 pontos da portaria e os 2.375 da ficha.

- A edição é escolhida na barra lateral.
- Edições encerradas ficam somente leitura para avaliadores. O administrador continua podendo registrar dados de memória nelas.
- Ferramentas do editor do Apps Script:
  - `definirEdicaoAtiva('2027', ['2024','2025','2026'])`
  - `copiarEstruturaEdicao('2027','2028')`

## Implantação na conta institucional

O administrador faz estes passos uma única vez, logado com **josue.silva@tjac.jus.br**.

1. **Ativar a API do Apps Script:** acesse https://script.google.com/home/usersettings e ative a "API do Google Apps Script".
2. **Instalar o clasp** (requer Node.js 18 ou mais recente) e entrar com a conta institucional:
   ```bash
   npm install -g @google/clasp
   clasp login
   ```
3. **Criar o projeto e enviar o código:**
   ```bash
   cd premio-cnj-tjac/apps-script
   clasp create --type standalone --title "Sistema de Planos de Ação do Prêmio CNJ de Qualidade no TJAC" --rootDir .
   clasp push
   ```
   Sem clasp: crie um projeto em script.google.com e cole cada arquivo `.gs`, o `Index.html` e o `appsscript.json`. Para ver o manifesto, use Configurações → "Mostrar appsscript.json".
4. **Instalar o banco:** no editor, abra `Instalacao.gs`, selecione `instalarSistema` e clique em **Executar**. Autorize as permissões. Essa função:
   - cria a planilha "BD - …" e a pasta "Arquivos - …" no seu Drive;
   - cria a conta do administrador com a senha 1234;
   - carrega os resultados oficiais de 2024 a 2026 e os requisitos de 2027;
   - agenda os alertas diários de prazo para as 7h.
5. **Publicar:** em **Implantar → Nova implantação → App da Web**, escolha "Executar como: **Eu**" e "Quem pode acessar: **Qualquer pessoa em tjac.jus.br**". O link gerado é o endereço do sistema.
6. **Entrar e trocar a senha.** Em seguida, cadastre os usuários em **Usuários → Cadastro em lote**, com uma linha por pessoa no formato `email;Nome;UNIDADE`.

**Se o sistema já estava instalado** com a versão anterior, publique o código novo (`clasp push`) e execute **`atualizarDadosOficiais()`** no editor. Essa função inclui a edição 2024, os resultados oficiais e as colunas novas. Ela também troca a estrutura provisória de 2027 pelos requisitos da portaria, mas só se ninguém tiver trabalhado nela ainda. Caso contrário, mantém o que existe e avisa no log.

Para atualizar depois, rode `npm run build` em `frontend/`, depois `clasp push` em `apps-script/`, e por fim faça uma nova versão em **Implantar → Gerenciar implantações**.

## Desenvolvimento local

```bash
cd frontend
npm install
npm run dev                     # interface + emulador do Apps Script (http://127.0.0.1:8080)
node tests/backend.test.mjs     # 21 testes das regras de acesso, edições e arquivos
npm run build                   # gera ../apps-script/Index.html
```

O emulador (`scripts/gas-emulator-plugin.mjs`) executa os próprios arquivos `.gs` com versões em memória de Planilha, Drive e Cache. O estado é salvo em `.gas-emulador/` (fora do Git). Os scripts de dados são:

- `scripts/gerar-semente.mjs`: gera `SementeItens.gs` e `SementesOficiais.gs`;
- `scripts/extrair-ficha.py`: lê a Ficha Avaliativa a partir de um PDF convertido com `pdftotext -layout`.

## Importar dados do sistema antigo

O sistema anterior (Lovable/Supabase) foi exportado num ZIP, `sistema-cnj-dados.zip`, com as tabelas em CSV e os anexos. **Esse ZIP tem dados institucionais e pessoais e não deve ser colocado neste repositório.**

1. Envie o ZIP, sem descompactar, para o seu Drive institucional.
2. No editor do Apps Script, execute **`importarDadosLegados`**.
3. Confira o relatório no registro de execução. Se executar de novo, nada é duplicado.

O que a rotina faz:

- **Tabelas:** ações, evidências, indicadores e itens do Prêmio entram na **edição 2026**, com os IDs originais. A agenda (eventos e convites) não tem edição. Os eventos passam a pertencer ao administrador, porque os autores do sistema antigo não existem aqui.
- **Itens do Prêmio 2026:** os 96 itens semeados a partir da ficha são **substituídos** pelos 290 itens de trabalho, com setores, status, observações e evidências. O resultado oficial do CNJ é anexado a cada item correspondente:
  - quando o resultado é por alínea, vai para a linha com o mesmo código (a.1, b.2…) ou, se ela não existir, para a alínea-mãe;
  - quando o resultado é do inciso inteiro, vai para a primeira linha do inciso, com o máximo oficial em `pontuacao_maxima_cnj` (por exemplo, "65 de 85" no 9º I).

  Os totais conferem: 2.085 pontos obtidos de 2.375 aplicáveis.
- **Proteção:** se algum item de 2026 já tiver sido alterado neste sistema, a importação para e não grava nada. Para forçar a substituição, use `importarDadosLegadosSubstituindoItens`.
- **Anexos:** os arquivos vão para `evidencias/2026` no Drive, com os mesmos caminhos lógicos, e os links dos registros continuam funcionando. Arquivos sem registro vinculado ficam em `evidencias/2026/sem-vinculo`.

Usuários, perfis e configurações não vêm no pacote: cadastre as pessoas pelo **Cadastro em lote**. Para CSVs avulsos, continua disponível `importarCsvDoDrive('ID_DA_PASTA', '2026')`.

## Limitações e riscos

- **Cotas do Apps Script:** cada ação na tela é uma chamada ao servidor, com cerca de 0,5 a 2 segundos de latência. O sistema comporta bem dezenas de usuários simultâneos, não centenas. A planilha suporta com folga o volume do Prêmio, com milhares de linhas.
- **Compartilhamento de arquivos:** os anexos ficam no Drive do administrador. Se a política do Workspace do TJAC bloquear o compartilhamento "qualquer pessoa do domínio com o link", o sistema dá acesso de leitura individualmente a quem abrir o arquivo.
- **E-mails:** são enviados pela conta do administrador, com limite diário do Workspace (cerca de 1.500 por dia). A senha inicial **não** é enviada por e-mail.
- **Assistente de IA:** fica desligado até que uma propriedade de script `GEMINI_API_KEY` seja configurada. Antes de ativar, avalie a política de IA e de proteção de dados do TJAC.
- **Módulo "Externo"** (login de terceiros fora do domínio): foi removido, porque contraria o requisito de acesso exclusivo com conta institucional.
- **Requisitos 2027:** a pontuação máxima foi extraída automaticamente dos anexos da portaria, que são tabelas em PDF com colunas que se misturam. A soma por eixo é coerente com 2026, mas vale uma conferência do administrador antes do uso oficial. A portaria permite ajustes nos anexos de 2027 (art. 1º, § 3º), e nesse caso basta atualizar `dados/requisitos-2027.json` e gerar as sementes de novo.

`referencia-lovable/` guarda o código original das funções e migrações do Supabase, apenas para consulta.

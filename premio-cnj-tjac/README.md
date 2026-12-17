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

| Edição | Situação | Conteúdo |
|---|---|---|
| 2025 | Memória (encerrada) | Vazia: os dados de 2025 não estavam no código recebido. Podem ser importados (ver abaixo). |
| 2026 | Memória (encerrada) | **Resultado oficial do TJAC: Diamante, 2.085 de 2.375 pontos (87,79%).** São 96 itens com pontuação máxima, pontuação obtida e comentário do CNJ, extraídos da Ficha Avaliativa (`dados/ficha-avaliativa-tjac-2026.json`). |
| 2027 | **Vigente** | 96 itens com estrutura **provisória**, copiada de 2026. É preciso conferir com a Portaria do Prêmio 2027. |

- A edição é escolhida na barra lateral.
- Edições encerradas ficam somente leitura para avaliadores. O administrador continua podendo registrar dados de memória nelas.
- Ferramentas do editor do Apps Script:
  - `definirEdicaoAtiva('2027', ['2025','2026'])`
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
   - carrega os itens de 2026 e 2027;
   - agenda os alertas diários de prazo para as 7h.
5. **Publicar:** em **Implantar → Nova implantação → App da Web**, escolha "Executar como: **Eu**" e "Quem pode acessar: **Qualquer pessoa em tjac.jus.br**". O link gerado é o endereço do sistema.
6. **Entrar e trocar a senha.** Em seguida, cadastre os usuários em **Usuários → Cadastro em lote**, com uma linha por pessoa no formato `email;Nome;UNIDADE`.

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

- `scripts/gerar-semente.mjs`: gera `SementeItens.gs` e `SementeResultado2026.gs`;
- `scripts/extrair-ficha.py`: lê a Ficha Avaliativa a partir de um PDF convertido com `pdftotext -layout`.

## Importar dados do sistema antigo

O código recebido **não contém os registros** do Supabase: ações, evidências, indicadores, agenda e arquivos.

1. No Supabase/Lovable, exporte cada tabela como CSV, com o nome do arquivo igual ao da tabela (por exemplo, `acoes.csv`).
2. Coloque os CSVs numa pasta do Drive.
3. No editor, execute `importarCsvDoDrive('ID_DA_PASTA', '2026')`.

Usuários não são importados: cadastre-os pelo **Cadastro em lote**. Os arquivos anexados precisam ser reenviados ou copiados para a pasta do sistema.

## Limitações e riscos

- **Cotas do Apps Script:** cada ação na tela é uma chamada ao servidor, com cerca de 0,5 a 2 segundos de latência. O sistema comporta bem dezenas de usuários simultâneos, não centenas. A planilha suporta com folga o volume do Prêmio, com milhares de linhas.
- **Compartilhamento de arquivos:** os anexos ficam no Drive do administrador. Se a política do Workspace do TJAC bloquear o compartilhamento "qualquer pessoa do domínio com o link", o sistema dá acesso de leitura individualmente a quem abrir o arquivo.
- **E-mails:** são enviados pela conta do administrador, com limite diário do Workspace (cerca de 1.500 por dia). A senha inicial **não** é enviada por e-mail.
- **Assistente de IA:** fica desligado até que uma propriedade de script `GEMINI_API_KEY` seja configurada. Antes de ativar, avalie a política de IA e de proteção de dados do TJAC.
- **Módulo "Externo"** (login de terceiros fora do domínio): foi removido, porque contraria o requisito de acesso exclusivo com conta institucional.
- **Portaria do Prêmio 2027:** o site atos.cnj.jus.br recusou o acesso automatizado. Por isso a estrutura de 2027 é provisória e deve ser revisada pelo administrador, ou gerada a partir do PDF da portaria.

`referencia-lovable/` guarda o código original das funções e migrações do Supabase, apenas para consulta.

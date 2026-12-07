const api = window.supabase.createClient(
  'https://nktvgbzwhqslrgoefmxx.supabase.co',
  'sb_publishable_veaCN1mlxiBJnlK5FR0rIg_R3IB71r1',
  {auth: {persistSession: false, detectSessionInUrl: false}}
);
const el = id => document.getElementById(id);
const moeda = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'});
const valor = centavos => centavos == null ? '—' : moeda.format(centavos / 100);
const exports = document.querySelectorAll('[data-export]');
let painel;
let tabela;

function opcoes(select, caption, values) {
  select.replaceChildren(new Option(caption, ''), ...values.map(value => new Option(value, value)));
}

function render() {
  const grau = el('grau').value;
  const unidade = el('unidade').value;
  const unidades = painel.unidades.filter(item => !grau || item.grau === grau);
  const atual = unidades.find(item => item.unidade === unidade);
  const selecionadas = atual ? [atual] : unidades;
  const total = selecionadas.reduce((sum, item) => sum + (item.centavos ?? 0), 0);
  const comPremio = selecionadas.filter(item => item.centavos > 0).length;
  el('resumo').textContent = [
    selecionadas.length + ' unidade(s)',
    comPremio + ' com valor simulado',
    selecionadas.reduce((sum, item) => sum + item.servidores.length, 0) + ' vínculos por unidade e matrícula',
    'Total simulado ' + valor(total)
  ].join(' · ');
  const classes = new Map();
  for (const item of selecionadas) {
    if (item.centavos > 0) classes.set(item.classe, (classes.get(item.classe) ?? 0) + item.centavos);
  }
  el('grafico').replaceChildren(...Array.from(classes, ([classe, centavos]) => {
    const item = document.createElement('div');
    const label = document.createElement('span');
    label.textContent = classe + ' · ' + valor(centavos);
    const barra = document.createElement('meter');
    barra.max = total || 1;
    barra.value = centavos;
    barra.setAttribute('aria-label', label.textContent);
    item.append(label, barra);
    return item;
  }));
  if (!classes.size) el('grafico').textContent = 'Sem valores simulados para este filtro.';
  const titulo = atual ? 'Rateio individual · ' + atual.unidade : 'Resultados por unidade';
  tabela = atual ? {
    titulo, colunas: ['Servidor', 'Matrícula', 'Valor simulado'],
    linhas: atual.servidores.map(item => [item.nome, item.matricula, item.centavos == null ? null : item.centavos / 100]),
    dinheiro: 2
  } : {
    titulo, colunas: ['Unidade', 'Grau', 'Classificação', 'Pontos', 'Vínculos', 'Valor simulado'],
    linhas: unidades.map(item => [
      item.unidade, item.grau, item.classe, item.pontos, item.servidores.length,
      item.centavos == null ? null : item.centavos / 100
    ]),
    dinheiro: 5
  };
  el('titulo-tabela').textContent = titulo;
  el('colunas').replaceChildren(linha(tabela.colunas, 'th'));
  el('linhas').replaceChildren(...tabela.linhas.map(row => linha(formatar(row), 'td')));
  exports.forEach(button => { button.disabled = !tabela.linhas.length; });
}

function linha(celulas, tag) {
  const row = document.createElement('tr');
  for (const value of celulas) {
    const cell = document.createElement(tag);
    if (tag === 'th') cell.scope = 'col';
    cell.textContent = value;
    row.append(cell);
  }
  return row;
}

function formatar(row) {
  return row.map((value, index) => index === tabela.dinheiro ? valor(value == null ? null : value * 100) : String(value));
}

function atualizarUnidades() {
  const grau = el('grau').value;
  opcoes(el('unidade'), 'Todas as unidades', painel.unidades
    .filter(item => !grau || item.grau === grau).map(item => item.unidade));
  render();
}

function fecharPainel() {
  painel = tabela = undefined;
  el('painel').hidden = true;
  el('login').hidden = false;
  for (const id of ['unidade', 'grau', 'colunas', 'linhas', 'resumo', 'atualizacao', 'grafico']) el(id).replaceChildren();
  el('titulo-tabela').textContent = 'Resultados por unidade';
}

el('form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button');
  const dados = new FormData(form);
  form.elements.password.value = '';
  submit.disabled = true;
  el('mensagem').textContent = 'Verificando acesso…';
  try {
    const {error: erroLogin} = await api.auth.signInWithPassword({
      email: dados.get('email').trim(), password: dados.get('password')
    });
    if (erroLogin) throw new Error('Confira o e-mail e a senha da conta institucional.');
    const {data, error} = await api.rpc('segep_painel_restrito');
    if (error) throw new Error(error.code === '42501'
      ? 'Esta conta ainda precisa de autorização da SEGEP.'
      : 'Não foi possível consultar o Supabase agora. Tente novamente.');
    painel = data;
    el('atualizacao').textContent = data.atualizacao ? 'Atualização no painel de origem · ' + data.atualizacao : '';
    opcoes(el('grau'), 'Todos os graus', [...new Set(data.unidades.map(item => item.grau))].sort());
    atualizarUnidades();
    el('login').hidden = true;
    el('painel').hidden = false;
    el('mensagem').textContent = '';
  } catch (error) {
    fecharPainel();
    await api.auth.signOut({scope: 'local'});
    el('mensagem').textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
api.auth.onAuthStateChange(event => {
  if (event === 'SIGNED_OUT') fecharPainel();
});
el('sair').addEventListener('click', async () => {
  fecharPainel();
  await api.auth.signOut({scope: 'local'});
  el('mensagem').textContent = 'Sessão encerrada.';
});
el('grau').addEventListener('change', atualizarUnidades);
el('unidade').addEventListener('change', render);

function baixarCSV() {
  const texto = [tabela.colunas, ...tabela.linhas.map(formatar)].map(row => row.map(value => {
    const seguro = /^[\s]*[=+\-@\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + seguro.replaceAll('"', '""') + '"';
  }).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', texto], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'segep-rateio.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function baixarXLS() {
  const xlsx = window.XLSX;
  const book = xlsx.utils.book_new();
  const sheet = xlsx.utils.aoa_to_sheet([
    ['SEGEP · Bonificação do Prêmio TJAC'],
    [tabela.titulo], ['Valores provisórios'], [], tabela.colunas, ...tabela.linhas
  ]);
  sheet['!cols'] = tabela.colunas.map((_, i) => ({wch: i === 0 ? 64 : 20}));
  tabela.linhas.forEach((row, i) => {
    const cell = sheet[xlsx.utils.encode_cell({r: i + 5, c: tabela.dinheiro})];
    if (cell) cell.z = '"R$" #,##0.00';
  });
  xlsx.utils.book_append_sheet(book, sheet, 'Rateio');
  xlsx.writeFile(book, 'segep-rateio.xls', {bookType: 'biff8'});
}

function baixarPDF() {
  const {jsPDF} = window.jspdf;
  const doc = new jsPDF({orientation: 'landscape', format: 'a4'});
  const larguras = tabela.colunas.length === 3 ? [170, 40, 52] : [119, 18, 43, 21, 22, 39];
  let y;
  function cabecalho() {
    doc.setTextColor('#00666c');
    doc.setFontSize(11);
    doc.text('TJAC · SEGOV / SEGEP · Valores provisórios', 17, 31);
    doc.setTextColor('#0b2543');
    doc.setFontSize(13);
    doc.text(doc.splitTextToSize(tabela.titulo, 262), 17, 40);
    doc.setFillColor('#00666c');
    doc.rect(17, 55, 262, 8, 'F');
    doc.setTextColor('#ffffff');
    doc.setFontSize(9);
    y = 55;
    let x = 17;
    tabela.colunas.forEach((text, index) => {
      doc.text(text, x + 2, y + 5);
      x += larguras[index];
    });
    y = 63;
  }
  cabecalho();
  tabela.linhas.forEach((row, index) => {
    const textos = formatar(row).map((text, i) => doc.splitTextToSize(text, larguras[i] - 4));
    const altura = 4 + 4 * Math.max(...textos.map(lines => lines.length));
    if (y + altura > 192) { doc.addPage(); cabecalho(); }
    if (index % 2 === 0) {
      doc.setFillColor('#eaf4f3');
      doc.rect(17, y, 262, altura, 'F');
    }
    doc.setTextColor('#0b2543');
    let x = 17;
    textos.forEach((text, i) => {
      doc.text(text, x + 2, y + 5);
      x += larguras[i];
    });
    y += altura;
  });
  doc.save('segep-rateio.pdf');
}

const formatos = {csv: baixarCSV, xls: baixarXLS, pdf: baixarPDF};
exports.forEach(button => button.addEventListener('click', () => {
  el('mensagem').textContent = '';
  try { formatos[button.dataset.export](); }
  catch { el('mensagem').textContent = 'Não foi possível gerar a exportação. Tente novamente.'; }
}));

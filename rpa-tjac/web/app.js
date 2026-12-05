const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const labels = {
  'Excelência': ['excelencia.png', '≥ 95%', '--ex', '#ebf8f4'],
  'Diamante': ['diamante.png', '90 a 94%', '--di', '#e9f6fb'],
  'Ouro': ['ouro.png', '82 a 89%', '--ou', '#fff7df'],
  'Prata': ['prata.png', '72 a 81%', '--pr', '#eef1f5'],
  'Sem Premiação': [null, '', '--sp', '#fff0f2'],
};
const order = new Intl.Collator('pt-BR', {numeric: true});
const decimal = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', {style:'percent', maximumFractionDigits:2});
let data, lotacoes, filtered = [], metaKeys = [];

async function json(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

async function load() {
  const settings = await json('supabase.json');
  if (settings.url && settings.publishableKey) {
    try {
      const endpoint = new URL('/rest/v1/qualidade_tjac_snapshot', settings.url);
      endpoint.search = 'select=dados&id=eq.2026';
      const result = await json(endpoint, {
        headers: {apikey: settings.publishableKey},
        signal: AbortSignal.timeout(9000),
      });
      if (result[0]?.dados?.registros?.length) return [result[0].dados, 'Dados do Supabase'];
    } catch (error) {
      console.warn('Consulta ao Supabase indisponível', error);
    }
  }
  return [await json('dados.json'), 'Cópia da coleta do painel oficial'];
}

function options(id, values) {
  const select = $(id);
  const current = select.value;
  const placeholder = select.options[0];
  select.replaceChildren(placeholder, ...values.map(value => new Option(value, value)));
  if (values.includes(current)) select.value = current;
}

function chart(id, rows, field, format, baseline) {
  const content = document.createDocumentFragment();
  const max = Math.max(baseline, ...rows.map(row => row[field]));
  for (const row of rows) {
    const bar = el('div', undefined, 'bar');
    const label = el('span', row.unidade, 'bar-name');
    label.title = row.unidade;
    const track = el('span', undefined, 'track');
    track.setAttribute('aria-hidden', 'true');
    const fill = el('span', undefined, 'fill');
    fill.style.display = 'block';
    fill.style.width = Math.max(0, row[field] / max * 100) + '%';
    fill.style.setProperty('--tone', 'var(' + labels[row.classe || 'Sem Premiação'][2] + ')');
    track.append(fill);
    bar.append(label, track, el('b', format.format(row[field])));
    content.append(bar);
  }
  $(id).replaceChildren(rows.length ? content : el('p', 'Nenhuma unidade encontrada.'));
}

function tableValues(row) {
  return [row.grau, row.unidade, row.classe, decimal.format(row.pontos),
    percent.format(row.proporcao), ...metaKeys.map(key => row.metas[key] ?? '')];
}

function headers() {
  return ['Grau', 'Unidade Judiciária', 'Classificação', 'Pontos', 'Percentual', ...metaKeys];
}

function render() {
  if (!data) return;
  const pool = data.registros.filter(row => !$('grau').value || row.grau === $('grau').value);
  options('unidade', [...new Set(pool.map(row => row.unidade))].sort(order.compare));
  filtered = pool.filter(row => (!$('unidade').value || row.unidade === $('unidade').value)
    && (!$('classe').value || row.classe === $('classe').value));

  $('awards').replaceChildren(...Object.entries(labels).slice(0, 4).map(([name, [asset, range, tone, tint]]) => {
    const card = el('article', undefined, 'award');
    card.style.setProperty('--tone', 'var(' + tone + ')');
    card.style.setProperty('--tint', tint);
    const heading = el('h2');
    const icon = el('img'); icon.src = asset; icon.alt = '';
    heading.append(icon, name);
    card.append(heading, el('strong', filtered.filter(row => row.classe === name).length),
      el('p', range + ' de pontuação'));
    return card;
  }));
  if (Number.isInteger(lotacoes?.total)) {
    const card = el('article', undefined, 'award award-lotacoes');
    const download = el('a', 'Baixar CSV', 'download-lotacoes');
    download.href = 'lotacoes.csv';
    download.download = 'lotacoes.csv';
    download.setAttribute('aria-label', 'Baixar lista de lotações em CSV');
    const title = el('a', 'Lotações');
    title.href = '#lotacoes';
    const heading = el('h2');
    heading.append(title);
    card.append(heading, el('strong', decimal.format(lotacoes.total)), download);
    $('awards').append(card);
  }
  chart('points', [...filtered].sort((a,b) => b.pontos - a.pontos), 'pontos', decimal, 1);
  chart('ranking', [...filtered].sort((a,b) => b.proporcao - a.proporcao), 'proporcao', percent, 1);
  $('count').textContent = filtered.length === 1 ? '1 unidade' : filtered.length + ' unidades';
  $('export').disabled = !filtered.length;
  fillRows($('records'), filtered.map(tableValues));
}

function fillRows(container, records, cellType = 'td') {
  container.replaceChildren(...records.map(record => {
    const row = el('tr');
    row.append(...record.map(value => el(cellType, value)));
    return row;
  }));
}

function downloadCsv(filename, rows) {
  const cell = value => '"' + String(value).replaceAll('"', '""') + '"';
  const csv = rows.map(row => row.map(cell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], {type:'text/csv;charset=utf-8'}));
  const link = el('a');
  link.href = url; link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  const fields = /("(?:[^"]|"")*"|[^";\r\n]*)(;|\r\n|\n|\r|$)/g;
  for (const match of text.replace(/^\uFEFF/, '').trimEnd().matchAll(fields)) {
    if (!match[0] && !row.length) continue;
    const [, value, separator] = match;
    row.push(value.startsWith('"') ? value.slice(1,-1).replaceAll('""', '"') : value);
    if (separator !== ';') {
      rows.push(row);
      row = [];
    }
  }
  return rows;
}

async function initLotacoes() {
  try {
    const response = await fetch('lotacoes.csv');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const [columns, ...records] = parseCsv(await response.text());
    const unitIndex = columns?.indexOf('Unidade Judiciária') ?? -1;
    if (unitIndex === -1 || records.some(row => row.length !== columns.length)) {
      throw new Error('Colunas inválidas no CSV de Lotações.');
    }
    fillRows($('lotacoes-columns'), [columns], 'th');
    const unit = $('lotacoes-unidade');
    const button = $('lotacoes-export');
    options(unit.id, [...new Set(records.map(row => row[unitIndex]).filter(Boolean))].sort(order.compare));
    unit.disabled = false;
    let selection = records;
    const renderLotacoes = () => {
      selection = unit.value ? records.filter(row => row[unitIndex] === unit.value) : records;
      fillRows($('lotacoes-records'), selection);
      $('lotacoes-count').textContent = decimal.format(selection.length) +
        (selection.length === 1 ? ' registro' : ' registros');
      button.disabled = !selection.length;
    };
    unit.addEventListener('change', renderLotacoes);
    button.addEventListener('click', () => downloadCsv('lotacoes.csv', [columns, ...selection]));
    renderLotacoes();
  } catch (error) {
    console.error(error);
    $('lotacoes-count').textContent = 'Não foi possível carregar a tabela de lotações.';
  }
}

$('filters').addEventListener('change', render);
$('filters').addEventListener('submit', event => event.preventDefault());
$('clear').addEventListener('click', () => {
  $('filters').reset();
  render();
});
$('export').addEventListener('click', () =>
  downloadCsv('qualidade-tjac-2026.csv', [headers(), ...filtered.map(tableValues)]));
void initLotacoes();

$('status').textContent = 'Carregando dados…';
$('export').disabled = true;
try {
  const [payload, origin] = await load();
  data = payload;
  lotacoes = await json('lotacoes-resumo.json').catch(() => null);
  metaKeys = Object.keys(data.registros[0].metas);
  const row = el('tr');
  row.append(...headers().map(value => el('th', value)));
  $('columns').replaceChildren(row);
  options('grau', [...new Set(data.registros.map(row => row.grau))].sort(order.compare));
  options('classe', Object.keys(labels));
  $('source').href = data.fonte;
  $('updated').textContent = data.atualizado || 'Coleta em ' +
    new Intl.DateTimeFormat('pt-BR', {timeZone:'America/Rio_Branco'}).format(new Date(data.coletado));
  $('status').textContent = origin;
  render();
} catch (error) {
  console.error(error);
  $('status').textContent = 'Não foi possível carregar os dados. Recarregue a página para tentar novamente.';
}

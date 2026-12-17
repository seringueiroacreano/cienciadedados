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
let data, assignments, filtered = [], filteredAssignments = [], metaKeys = [], xlsManifest;

async function json(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

async function loadSupabase() {
  const settings = await json('supabase.json');
  if (settings.url && settings.publishableKey) {
    try {
      const endpoint = new URL('/rest/v1/qualidade_tjac_snapshot', settings.url);
      endpoint.search = 'select=dados&id=eq.2026';
      const result = await json(endpoint, {
        headers: {apikey: settings.publishableKey},
        signal: AbortSignal.timeout(9000),
      });
      if (result[0]?.dados?.registros?.length) return result[0].dados;
    } catch (error) {
      console.warn('Consulta ao Supabase indisponível', error);
    }
  }
  return null;
}

async function load() {
  const [remote, published] = await Promise.all([
    loadSupabase().catch(() => null), json('dados.json').catch(() => null),
  ]);
  if (remote && (!published || Date.parse(remote.coletado) >= Date.parse(published.coletado))) {
    const lotacoes = published?.lotacoes;
    if (lotacoes?.registros?.length && (
      !remote.lotacoes?.coletado || Date.parse(lotacoes.coletado) > Date.parse(remote.lotacoes.coletado)
    )) {
      return [{ ...remote, lotacoes }, 'Dados do Supabase'];
    }
    return [remote, 'Dados do Supabase'];
  }
  if (published) return [published, 'Coleta publicada do painel oficial'];
  throw new Error('Nenhuma coleta disponível.');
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

function currentFilters() {
  return [$('grau').value, $('unidade').value, $('classe').value];
}

function filterScope(filters) {
  return filters.filter(Boolean).join(' · ') || 'Todas as unidades';
}

function unitOptions() {
  const names = new Set(data?.registros.map(row => row.unidade));
  assignments?.records.forEach(row => names.add(assignments.unitName(row)));
  const sorted = [...names].filter(Boolean).sort(order.compare);
  options('unidade', sorted);
  options('lotacoes-unidade', sorted);
  $('lotacoes-unidade').value = $('unidade').value;
  $('lotacoes-unidade').disabled = !assignments;
}

function renderAssignments(selection, filters) {
  if (!assignments) return;
  const [degree, unit, prize] = filters;
  const matched = new Set(selection.map(row => row.unidade));
  filteredAssignments = assignments.records.filter(row => {
    const name = assignments.unitName(row);
    return (!unit || name === unit) && (!(degree || prize) || matched.has(name));
  });
  fillRows($('lotacoes-records'), filteredAssignments);
  const count = filteredAssignments.length;
  $('lotacoes-count').textContent = count
    ? decimal.format(count) + (count === 1 ? ' registro' : ' registros')
    : 'Nenhuma lotação para os filtros selecionados.';
  $('lotacoes-export').disabled = !count;
  $('lotacoes-export-xls').disabled = !count;
  const pdf = $('lotacoes-export-pdf');
  pdf.disabled = !count || pdf.getAttribute('aria-busy') === 'true';
}

function render() {
  const filters = currentFilters();
  if (!data) {
    renderAssignments([], filters);
    return;
  }
  const [degree, unit, prize] = filters;
  $('lotacoes-unidade').value = unit;
  filtered = data.registros.filter(row => (!degree || row.grau === degree)
    && (!unit || row.unidade === unit) && (!prize || row.classe === prize));
  renderAssignments(filtered, filters);
  $('filter-context').textContent = filterScope(filters);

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
  if (assignments) {
    const card = el('article', undefined, 'award award-lotacoes');
    const download = el('button', 'Baixar CSV', 'download-lotacoes');
    download.type = 'button';
    download.disabled = !filteredAssignments.length;
    download.addEventListener('click', () => $('lotacoes-export').click());
    download.setAttribute('aria-label', 'Baixar lista de lotações em CSV');
    const title = el('a', 'Lotações');
    title.href = '#lotacoes';
    const heading = el('h2');
    heading.append(title);
    card.append(heading, el('strong', decimal.format(filteredAssignments.length)), download);
    $('awards').append(card);
  }
  chart('ranking', [...filtered].sort((a,b) => b.proporcao - a.proporcao), 'proporcao', percent, 1);
  $('count').textContent = !filtered.length ? 'Nenhum indicador para os filtros selecionados.' :
    filtered.length === 1 ? '1 unidade' : filtered.length + ' unidades';
  $('export').disabled = !filtered.length;
  $('export-xls').disabled = !filtered.length;
  $('export-pdf').disabled = !filtered.length || $('export-pdf').getAttribute('aria-busy') === 'true';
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

async function downloadPdf(button, status, enabled, generate) {
  const label = button.textContent;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.textContent = 'Gerando PDF…';
  status.textContent = '';
  try {
    await generate(await import('./pdf.js?v=20261206-2'));
  } catch (error) {
    console.error(error);
    status.textContent = error.message.startsWith('Os indicadores')
      ? error.message
      : 'Não foi possível gerar o PDF. Tente novamente.';
  } finally {
    button.textContent = label;
    button.removeAttribute('aria-busy');
    button.disabled = !enabled();
  }
}

async function downloadXls(key, timestamp, status, name) {
  status.textContent = '';
  try {
    xlsManifest ??= await json('xls/manifesto.json?v=20261206-2');
    const assignments = key[0] === 'lotacoes';
    const published = assignments ? xlsManifest.lotacoes_coletado : xlsManifest.coletado;
    const filename = xlsManifest.arquivos[JSON.stringify(key)];
    if (published !== timestamp || !filename) {
      status.textContent = 'A planilha desta seleção ainda não está disponível para a coleta exibida.';
      return;
    }
    const link = el('a');
    link.href = 'xls/' + filename;
    link.download = name + '.xls';
    link.click();
  } catch (error) {
    console.error(error);
    status.textContent = 'Não foi possível baixar o XLS. Tente novamente.';
  }
}

function collectionDate(timestamp) {
  return new Intl.DateTimeFormat('pt-BR', {timeZone:'America/Rio_Branco'}).format(new Date(timestamp));
}

async function buildIndicatorsPdf(pdf, selection, scope) {
  const source = selection.every(unit => unit.indicadores?.length) ? data : await json('dados.json');
  if (source !== data && data.atualizado && source.atualizado && data.atualizado !== source.atualizado) {
    throw new Error('Os indicadores da coleta atual ainda não estão disponíveis para exportar.');
  }
  const sourceUnits = new Map(source.registros.map(unit => [JSON.stringify([unit.grau, unit.unidade]), unit]));
  const units = selection.map(unit => {
    const sourceUnit = sourceUnits.get(JSON.stringify([unit.grau, unit.unidade]));
    if (!sourceUnit?.indicadores?.length || sourceUnit.pontos !== unit.pontos) {
      throw new Error('Os indicadores da unidade selecionada não correspondem à pontuação atual do painel.');
    }
    return {...unit, percentual: percent.format(unit.proporcao), indicadores: sourceUnit.indicadores};
  });
  await pdf.downloadIndicatorsPdf(units, scope, 'Coleta em ' + collectionDate(source.coletado));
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

async function initLotacoes(snapshot) {
  try {
    const [sample, aliases] = await Promise.all([
      snapshot.then(([payload]) => payload.lotacoes).catch(() => null),
      json('unidades-lotacoes.json'),
    ]);
    let columns = sample?.colunas;
    let records = sample?.registros;
    let summary = sample;
    if (!columns || !records) {
      const response = await fetch('lotacoes.csv');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      [columns, ...records] = parseCsv(await response.text());
      summary = await json('lotacoes-resumo.json');
    }
    const unitIndex = columns?.indexOf('Unidade Judiciária') ?? -1;
    if (unitIndex === -1 || records.some(row => row.length !== columns.length)) {
      throw new Error('Colunas inválidas no CSV de Lotações.');
    }
    fillRows($('lotacoes-columns'), [columns], 'th');
    assignments = {
      records,
      unitName: row => aliases[row[unitIndex]] ?? row[unitIndex],
    };
    const unit = $('lotacoes-unidade');
    const pdfButton = $('lotacoes-export-pdf');
    unitOptions();
    unit.addEventListener('change', () => {
      $('unidade').value = unit.value;
      render();
    });
    $('lotacoes-export').addEventListener('click', () =>
      downloadCsv('lotacoes.csv', [columns, ...filteredAssignments]));
    pdfButton.addEventListener('click', () => {
      const rows = filteredAssignments;
      const filters = currentFilters();
      void downloadPdf(pdfButton, $('lotacoes-pdf-status'), () => filteredAssignments.length, pdf =>
        pdf.downloadAssignmentsPdf(rows, filters[1], 'Coleta em ' + collectionDate(summary.coletado), filterScope(filters)));
    });
    $('lotacoes-export-xls').addEventListener('click', () => {
      const filters = currentFilters();
      void downloadXls(['lotacoes', ...filters], summary.coletado, $('lotacoes-pdf-status'),
        filters[1] ? 'lotacoes-tjac-unidade' : 'lotacoes-tjac');
    });
    render();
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
$('export-pdf').addEventListener('click', () => {
  const selection = filtered;
  const scope = filterScope(currentFilters());
  void downloadPdf($('export-pdf'), $('indicadores-pdf-status'), () => filtered.length,
    pdf => buildIndicatorsPdf(pdf, selection, scope));
});
$('export-xls').addEventListener('click', () => {
  const key = ['metas', ...currentFilters()];
  void downloadXls(key, data.coletado, $('indicadores-pdf-status'),
    key[2] ? 'metas-e-indicadores-tjac-unidade' : 'metas-e-indicadores-tjac');
});
const snapshot = load();
void initLotacoes(snapshot);

$('status').textContent = 'Carregando dados…';
$('export').disabled = true;
try {
  const [payload, origin] = await snapshot;
  data = payload;
  unitOptions();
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

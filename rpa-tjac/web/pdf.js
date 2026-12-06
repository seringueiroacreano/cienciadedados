const left = 17;
const right = 193;
const width = right - left;
const teal = '#006e73';
const navy = '#0b2543';
const muted = '#465e66';
const border = '#cfdfdf';
const pale = '#e7f4f3';
const stripe = '#f3f8f8';
const number = new Intl.NumberFormat('pt-BR');
let library;

function loadLibrary() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('./pdf-vendor/jspdf-4.2.0.umd.min.js', import.meta.url).href;
    script.onload = () => resolve(window.jspdf.jsPDF);
    script.onerror = () => {
      script.remove();
      library = undefined;
      reject(new Error('Falha ao carregar a biblioteca de PDF.'));
    };
    document.head.append(script);
  });
  return library;
}

async function createPdf(title) {
  const Pdf = await loadLibrary();
  const doc = new Pdf({unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true});
  doc.setProperties({title, subject: 'Prêmio de Qualidade TJAC 2026'});
  return doc;
}

function text(doc, value, x, y, {size = 10, color = navy, bold = false, align = 'left'} = {}) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  doc.setTextColor(color);
  doc.text(String(value), x, y, {align});
}

function lines(doc, value, maxWidth, size, bold = false) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  return doc.splitTextToSize(String(value), maxWidth);
}

function rule(doc, y) {
  doc.setDrawColor(border);
  doc.setLineWidth(.2);
  doc.line(left, y, right, y);
}

function rect(doc, x, y, w, h, color) {
  doc.setFillColor(color);
  doc.rect(x, y, w, h, 'F');
}

function heading(doc, label, title, subtitle) {
  rect(doc, left, 33, 8, .9, teal);
  text(doc, label, left + 11, 34, {size: 9, color: teal, bold: true});
  let y = 47;
  for (const line of lines(doc, title, width, 19, true)) {
    text(doc, line, left, y, {size: 19, bold: true});
    y += 7.3;
  }
  if (subtitle) {
    for (const line of lines(doc, subtitle, width, 9.5)) {
      text(doc, line, left, y, {size: 9.5, color: muted});
      y += 4.3;
    }
  }
  return y + 4;
}

function metrics(doc, y, entries) {
  const cell = (width - (entries.length - 1) * 3) / entries.length;
  entries.forEach(([value, label], index) => {
    const x = left + index * (cell + 3);
    rect(doc, x, y, cell, 18, pale);
    text(doc, value, x + 3.5, y + 8, {size: 16, color: teal, bold: true});
    text(doc, label, x + 3.5, y + 14, {size: 8.5, color: muted});
  });
}

function table(doc, y, columns, records, onNewPage) {
  function header(top) {
    rect(doc, left, top, width, 6, teal);
    let x = left;
    for (const [name, span, align] of columns) {
      text(doc, name, align === 'right' ? x + span - 2 : x + 2, top + 4,
        {size: 8.5, color: '#ffffff', bold: true, align});
      x += span;
    }
    return top + 6;
  }

  y = header(y);
  records.forEach((record, index) => {
    const wrapped = record.map((value, col) => lines(doc, value, columns[col][1] - 4, 8.5));
    const height = Math.max(4.55, Math.max(...wrapped.map(cell => cell.length)) * 3.35 + 1.2);
    if (y + height > 263) {
      doc.addPage();
      y = header(onNewPage());
    }
    if (index % 2 === 0) rect(doc, left, y, width, height, stripe);
    let x = left;
    columns.forEach(([, span, align], col) => {
      for (let line = 0; line < wrapped[col].length; line++) {
        text(doc, wrapped[col][line], align === 'right' ? x + span - 2 : x + 2,
          y + 3.25 + line * 3.35, {size: 8.5, align});
      }
      x += span;
    });
    y += height;
  });
  return y;
}

function finish(doc, filename, indexPage, firstUnitPage) {
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    rule(doc, 266);
    if (indexPage && page >= firstUnitPage) {
      text(doc, 'Índice de unidades', left, 271, {size: 8, color: teal, bold: true});
      doc.link(left, 267, 33, 6, {pageNumber: indexPage});
    } else {
      text(doc, 'Prêmio de Qualidade TJAC 2026', left, 271, {size: 8, color: muted});
    }
    text(doc, page + ' / ' + total, right, 271, {size: 8, color: muted, align: 'right'});
  }
  doc.save(filename);
}

const indicatorColumns = [
  ['Indicador', 88], ['Situação', 31], ['Resultado', 24, 'right'], ['Obtidos / possíveis', 33, 'right'],
];

function indicatorUnit(doc, unit, date) {
  const start = () => heading(doc, 'INDICADORES POR UNIDADE  /  ' + unit.grau, unit.unidade,
    number.format(unit.pontos) + ' pontos  ·  ' + unit.classe + '  ·  ' + unit.percentual);
  const completed = unit.indicadores.filter(row => row.situacao === 'Com resultado').length;
  const y = start();
  text(doc, number.format(completed) + ' com resultado  ·  ' +
    number.format(unit.indicadores.length - completed) + ' deduzidos', left, y - 2,
    {size: 8.5, color: muted});
  text(doc, date, right, y - 2, {size: 8.5, color: muted, align: 'right'});
  table(doc, y + 2, indicatorColumns, unit.indicadores.map(row => [
    row.nome, row.situacao, row.resultado || '—',
    row.obtidos === '' ? '—' : row.obtidos + ' / ' + row.possiveis,
  ]), start);
}

export async function downloadIndicatorsPdf(units, scope, date) {
  const doc = await createPdf('Metas e indicadores · TJAC 2026');
  const count = units.reduce((sum, unit) => sum + unit.indicadores.length, 0);
  const deducted = units.reduce((sum, unit) =>
    sum + unit.indicadores.filter(row => row.situacao === 'Deduzido').length, 0);
  if (units.length === 1) {
    indicatorUnit(doc, units[0], date);
    return finish(doc, 'metas-e-indicadores-tjac-unidade.pdf');
  }
  let y = heading(doc, 'RPA DE EXTRAÇÃO DE DADOS', 'Metas e indicadores', 'Prêmio de Qualidade TJAC 2026');
  text(doc, 'Resumo executivo', left, y, {size: 13, bold: true});
  y += 7;
  for (const line of lines(doc, scope, width, 10)) {
    text(doc, line, left, y, {color: muted});
    y += 4.5;
  }
  metrics(doc, y + 3, [[number.format(units.length), 'Unidades'],
    [number.format(count), 'Indicadores'], [number.format(deducted), 'Deduzidos']]);
  y += 31;
  text(doc, 'Classificação das unidades', left, y, {size: 12, bold: true});
  y += 7;
  const categories = [['Excelência','#008c80'], ['Diamante','#08769e'], ['Ouro','#a46d00'],
    ['Prata','#65727e'], ['Sem Premiação','#a84655']];
  for (const [category, color] of categories) {
    const total = units.filter(unit => unit.classe === category).length;
    text(doc, category, left, y, {size: 9});
    rect(doc, left + 45, y - 2.5, width - 57, 2.6, pale);
    if (total) rect(doc, left + 45, y - 2.5, (width - 57) * total / units.length, 2.6, color);
    text(doc, number.format(total), right, y, {size: 9, bold: true, align: 'right'});
    y += 6;
  }
  rule(doc, y + 1);
  y += 9;
  text(doc, 'Pontuação conferida com o painel por unidade.', left, y, {bold: true});
  y += 6;
  text(doc, 'Pontos nas fichas são apresentados como obtidos / possíveis.', left, y,
    {size: 9, color: muted});
  y += 6;
  text(doc, date, left, y, {size: 9, color: muted});
  y += 8;
  const indexPage = 2;
  text(doc, 'Consultar índice de unidades', left, y, {color: teal, bold: true});
  doc.link(left, y - 4, 57, 6, {pageNumber: indexPage});
  const perPage = 37;
  const indexCount = Math.ceil(units.length / perPage);
  for (let index = 0; index < indexCount; index++) doc.addPage();
  const places = units.map(unit => {
    doc.addPage();
    const page = doc.getNumberOfPages();
    indicatorUnit(doc, unit, date);
    return page;
  });

  for (let part = 0; part < indexCount; part++) {
    doc.setPage(indexPage + part);
    y = heading(doc, 'CONSULTA POR UNIDADE', 'Índice de unidades', 'Selecione uma unidade para abrir a ficha no PDF.');
    rect(doc, left, y - 3.6, width, 5.5, pale);
    text(doc, 'Grau', left + 2, y, {size: 8.5, bold: true});
    text(doc, 'Unidade Judiciária', left + 18, y, {size: 8.5, bold: true});
    text(doc, 'Página', right - 2, y, {size: 8.5, bold: true, align: 'right'});
    y += 6;
    units.slice(part * perPage, (part + 1) * perPage).forEach((unit, offset) => {
      const page = places[part * perPage + offset];
      if (offset % 2 === 0) rect(doc, left, y - 3.4, width, 5.15, stripe);
      text(doc, unit.grau, left + 2, y, {size: 8.5, color: muted, bold: true});
      text(doc, unit.unidade, left + 18, y, {size: 8.5});
      text(doc, page, right - 2, y, {size: 8.5, color: teal, bold: true, align: 'right'});
      doc.link(left, y - 3.6, width, 5.2, {pageNumber: page});
      y += 5.15;
    });
  }
  finish(doc, 'metas-e-indicadores-tjac.pdf', indexPage, indexPage + indexCount);
}

export async function downloadAssignmentsPdf(rows, unit, date, scope = unit || "Todas as unidades") {
  const doc = await createPdf('Lotações · TJAC 2026');
  const start = () => heading(doc, 'RPA DE EXTRAÇÃO DE DADOS', 'Lotações',
    scope + '  ·  Prêmio de Qualidade TJAC 2026');
  const y = start();
  text(doc, number.format(rows.length) + ' registros  ·  ' + date, left, y - 2, {size: 9, color: muted});
  const columns = [
    ['Matrícula', 21], ['Servidor', 57], ['Unidade Judiciária', 71], ['Permanência (meses)', 27, 'right'],
  ];
  table(doc, y + 2, columns, rows, start);
  finish(doc, unit ? 'lotacoes-tjac-unidade.pdf' : 'lotacoes-tjac.pdf');
}

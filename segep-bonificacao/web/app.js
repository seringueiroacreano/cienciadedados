const el = id => document.getElementById(id);
const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const states = ['Pendente','Em análise','Conferido'];
const storage = 'segep-demonstracao-conferencia-v1';
let edits = {};
try { edits = JSON.parse(localStorage.getItem(storage)) || {}; } catch {}
const response = await fetch('demo.json?v=2');
if (!response.ok) throw new Error('Dados da demonstração indisponíveis.');
const demo = await response.json();
const unitsResponse = await fetch('unidades-demo.json?v=3');
if (!unitsResponse.ok) throw new Error('Rateios fictícios indisponíveis.');
const unitRecords = await unitsResponse.json();
const grade = el('grau');
const unitSelector = el('unidade-rateio');
const stateFilter = el('status-filter');

function summary() {
  const group = grade.value ? [demo.graus[grade.value]] : Object.values(demo.graus);
  const categories = demo.categorias.map(([name, cap], i) => {
    const count = group.reduce((sum,item) => sum + item[i+1],0);
    return [name,count,count*cap];
  });
  return {
    units: group.reduce((sum,item) => sum + item[0],0),
    prizes: categories.reduce((sum,row) => sum + row[1],0),
    total: categories.reduce((sum,row) => sum + row[2],0),
    categories,
  };
}

function visibleTasks() {
  return demo.conferencias.map(([id,g,task,team,initial]) => {
    return [id,g,task,team,states.includes(edits[id]) ? edits[id] : initial];
  }).filter(row => !grade.value || row[1] === grade.value);
}

function chart(container, entries, format, colors) {
  const max = Math.max(1,...entries.map(([,value]) => value));
  container.replaceChildren(...entries.map(([name,value],i) => {
    const row = document.createElement('div');
    row.className = 'bar';
    const label = document.createElement('span');
    label.textContent = name;
    const text = document.createElement('strong');
    text.textContent = format(value);
    const track = document.createElement('span');
    track.className = 'track';
    track.setAttribute('aria-hidden','true');
    const bar = document.createElement('i');
    bar.style.width = 100 * value / max + '%';
    bar.style.setProperty('--bar',colors[i]);
    track.append(bar);
    row.append(label,text,track);
    return row;
  }));
}

function filteredTasks() {
  return visibleTasks().filter(row => !stateFilter.value || row[4] === stateFilter.value);
}

function renderQueue(focusId) {
  const tasks = visibleTasks();
  const progress = states.map(state => [state,tasks.filter(row => row[4] === state).length]);
  chart(el('chart-progress'),progress,String,['#997116','#317b9c','#006e73']);
  el('progress-summary').textContent = progress[2][1] + ' de ' + tasks.length + ' conferências concluídas na seleção.';
  const filtered = filteredTasks();
  el('queue-count').textContent = filtered.length ? filtered.length + (filtered.length === 1 ? ' item exibido' : ' itens exibidos') : 'Nenhum item para os filtros selecionados.';
  el('queue-csv').disabled = !filtered.length;
  let focus;
  el('queue').replaceChildren(...filtered.map(([id,g,task,team,state]) => {
    const tr = document.createElement('tr');
    for (const value of [g,task,team]) tr.insertCell().textContent = value;
    const select = document.createElement('select');
    select.setAttribute('aria-label','Situação de ' + task + ' em ' + g);
    select.replaceChildren(...states.map(value => new Option(value,value)));
    select.value = state;
    select.addEventListener('change',() => {
      edits[id] = select.value;
      try { localStorage.setItem(storage,JSON.stringify(edits)); } catch {}
      renderQueue(id);
    });
    tr.insertCell().append(select);
    if (id === focusId) focus = select;
    return tr;
  }));
  if (focusId) (focus || stateFilter).focus();
}

function render() {
  const data = summary();
  el('units').textContent = data.units;
  el('prizes').textContent = data.prizes;
  el('total').textContent = money.format(data.total);
  el('categories').replaceChildren(...data.categories.map(([name,count,amount]) => {
    const row = document.createElement('tr');
    for (const value of [name,count,money.format(amount)]) row.insertCell().textContent = value;
    return row;
  }));
  chart(el('chart-prizes'),data.categories.map(([name,,amount]) => [name,amount]),money.format,['#006e73','#287d9e','#997116']);
  el('xls').href = 'relatorios/segep-' + (grade.value.toLowerCase() || 'geral') + '.xls';
  renderQueue();
  renderUnitOptions();
}

function csv(name,rows) {
  const text = rows.map(row => row.map(value => '"' + String(value).replaceAll('"','""') + '"').join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
el('csv').addEventListener('click',() => {
  const {units,prizes,total,categories} = summary();
  csv('segep-simulacao.csv',[
    ['Demonstração com dados fictícios'], ['Grau',grade.value || 'Todos'],
    ['Unidades analisadas',units],['Unidades na simulação',prizes],['Valor simulado',money.format(total)],
    ['Categoria','Unidades','Valor simulado'], ...categories.map(([name,n,value]) => [name,n,money.format(value)]),
  ]);
});
el('queue-csv').addEventListener('click',() =>
  csv('segep-fila-demonstracao.csv',[
    ['Demonstração com dados fictícios'],['Grau','Conferência','Área responsável','Situação'],
    ...filteredTasks().map(([, ...row]) => row),
  ]));
el('pdf').addEventListener('click',() => {
  el('export-status').textContent = '';
  try {
    const doc = new window.jspdf.jsPDF({unit:'mm',format:'a4'});
    const {units,prizes,total,categories} = summary();
    doc.setTextColor('#006e73'); doc.setFontSize(10);
    doc.text('SECRETARIA DE GESTÃO DE PESSOAS',17,35);
    doc.setTextColor('#0b2543'); doc.setFontSize(21);
    doc.text('Bonificação do Prêmio TJAC',17,48);
    doc.setFontSize(10);
    doc.text('Demonstração com dados fictícios  ·  ' + (grade.value || 'Todos os graus'),17,58);
    doc.setFillColor('#e7f4f3'); doc.rect(17,64,176,19,'F');
    doc.text(units + ' unidades analisadas  ·  ' + prizes + ' na simulação',21,72);
    doc.text('Valor simulado  ' + money.format(total),21,78);
    doc.setFillColor('#006e73'); doc.rect(17,91,176,7,'F'); doc.setTextColor('#ffffff');
    doc.text('Categoria',21,96); doc.text('Unidades',126,96); doc.text('Valor simulado',188,96,{align:'right'});
    doc.setTextColor('#0b2543');
    categories.forEach(([name,count,amount],i) => {
      const y=98+i*8;
      if(i%2===0){doc.setFillColor('#f3f8f8'); doc.rect(17,y,176,8,'F');}
      doc.text(name,21,y+5); doc.text(String(count),141,y+5,{align:'right'});
      doc.text(money.format(amount),188,y+5,{align:'right'});
    });
    doc.setFontSize(9); doc.text('Referência normativa · Portaria nº 5.030/2026',17,270);
    doc.save('segep-simulacao.pdf');
  } catch {
    el('export-status').textContent = 'O PDF não foi gerado. Tente novamente.';
  }
});
function chosenUnit() {
  return unitRecords.find(unit => unit.id === unitSelector.value);
}

function renderUnitOptions() {
  const value = unitSelector.value;
  const available = unitRecords.filter(unit => !grade.value || unit.grau === grade.value);
  unitSelector.replaceChildren(new Option('Selecione uma unidade',''), ...available
    .map(unit => new Option(unit.nome + ' · ' + unit.grau,unit.id)));
  el('totais-unidade').replaceChildren(...available.map(unit => {
    const row = document.createElement('tr');
    const button = document.createElement('button');
    button.className = 'unit-link';
    button.type = 'button';
    button.textContent = unit.nome + ' · ' + unit.grau;
    button.addEventListener('click',() => {
      unitSelector.value = unit.id;
      renderUnit();
      el('rateio-summary').scrollIntoView({block:'nearest'});
    });
    row.insertCell().append(button);
    for (const value of [unit.categoria,unit.servidores.length,money.format(unit.centavos/100)]) {
      row.insertCell().textContent = value;
    }
    return row;
  }));
  if ([...unitSelector.options].some(option => option.value === value)) unitSelector.value = value;
  renderUnit();
}

function unitRows(unit) {
  return unit.servidores.map(([id,name,status,cents]) => [
    id,name,status,cents === null ? '—' : money.format(cents / 100),
  ]);
}

function renderUnit() {
  const unit = chosenUnit();
  el('rateio-status').textContent = '';
  for (const id of ['rateio-csv','rateio-xls','rateio-pdf']) el(id).disabled = !unit;
  el('rateio-summary').textContent = unit ?
    unit.categoria + ' · ' + unit.servidores.length + ' servidores · ' + money.format(unit.centavos / 100) + ' de total simulado' :
    'Selecione uma unidade para ver as parcelas por servidor.';
  el('rateio-records').replaceChildren(...(unit ? unitRows(unit) : []).map(values => {
    const row = document.createElement('tr');
    for (const value of values) row.insertCell().textContent = value;
    return row;
  }));
}

unitSelector.addEventListener('change',renderUnit);
el('rateio-csv').addEventListener('click',() => {
  const unit = chosenUnit();
  csv('rateio-' + unit.id + '.csv',[
    ['Demonstração com dados fictícios'], ['Unidade',unit.nome], ['Grau',unit.grau],
    ['Categoria',unit.categoria], ['Total simulado',money.format(unit.centavos/100)],
    ['Matrícula','Servidor','Situação','Parcela provisória'], ...unitRows(unit),
  ]);
});
el('rateio-xls').addEventListener('click',() => {
  const link = document.createElement('a');
  link.href = 'relatorios/rateio-' + chosenUnit().id + '.xls';
  link.download = '';
  link.click();
});
el('rateio-pdf').addEventListener('click',() => {
  const unit = chosenUnit();
  try {
    const doc = new window.jspdf.jsPDF({unit:'mm',format:'a4'});
    doc.setTextColor('#006e73'); doc.setFontSize(10); doc.text('SEGOV E SEGEP · RATEIO PROVISÓRIO',17,35);
    doc.setTextColor('#0b2543'); doc.setFontSize(20); doc.text(unit.nome,17,48);
    doc.setFontSize(10); doc.text('Demonstração com dados fictícios · ' + unit.grau + ' · ' + unit.categoria,17,57);
    doc.setFillColor('#e7f4f3'); doc.rect(17,63,176,13,'F');
    doc.text(unit.servidores.length + ' servidores · Total ' + money.format(unit.centavos/100),21,71);
    doc.setFillColor('#006e73'); doc.rect(17,83,176,7,'F'); doc.setTextColor('#ffffff');
    for (const [label,x] of [['Matrícula',21],['Servidor',66],['Situação',116],['Parcela',166]]) doc.text(label,x,88);
    doc.setTextColor('#0b2543');
    unitRows(unit).forEach(([id,name,state,value],index) => {
      const y = 90 + index*8;
      if(index%2===0){doc.setFillColor('#f3f8f8');doc.rect(17,y,176,8,'F');}
      doc.text(id,21,y+5); doc.text(name,66,y+5); doc.text(state,116,y+5); doc.text(value,189,y+5,{align:'right'});
    });
    doc.setFontSize(9); doc.text('Portaria nº 5.030/2026 · Simulação para conferência',17,270);
    doc.save('rateio-' + unit.id + '.pdf');
  } catch {
    el('rateio-status').textContent = 'O PDF não foi gerado. Tente novamente.';
  }
});

grade.addEventListener('change',render);
stateFilter.addEventListener('change',() => renderQueue());
render();

import { edicaoAtual } from '@/integrations/gas/transport';
import type { Acao, Indicador, Evidencia } from '@/types/cnj';

// Mapeamento de eixos
const eixoLabels: Record<string, string> = {
  governanca: 'Governança',
  produtividade: 'Produtividade',
  transparencia: 'Transparência',
  tecnologia: 'Tecnologia',
  sustentabilidade: 'Sustentabilidade',
};

const statusLabels: Record<string, string> = {
  planejada: 'Planejada',
  em_execucao: 'Em Execução',
  concluida: 'Concluída',
  atrasada: 'Atrasada',
};

// Exportar para CSV (Excel)
export function exportToCSV(data: any[], filename: string, headers: Record<string, string>) {
  const headerKeys = Object.keys(headers);
  const headerLabels = Object.values(headers);
  
  // BOM para UTF-8
  const BOM = '\uFEFF';
  
  // Cabeçalho
  let csv = BOM + headerLabels.join(';') + '\n';
  
  // Dados
  data.forEach(row => {
    const values = headerKeys.map(key => {
      let value = row[key] ?? '';
      
      // Formatações especiais
      if (key === 'eixo') value = eixoLabels[value] || value;
      if (key === 'status') value = statusLabels[value] || value;
      if (key === 'prazo_inicial' || key === 'prazo_final' || key === 'data_envio') {
        value = value ? new Date(value).toLocaleDateString('pt-BR') : '';
      }
      if (key === 'percentual_execucao') value = `${value}%`;
      
      // Escapar aspas e ponto e vírgula
      if (typeof value === 'string' && (value.includes(';') || value.includes('"') || value.includes('\n'))) {
        value = `"${value.replace(/"/g, '""')}"`;
      }
      
      return value;
    });
    csv += values.join(';') + '\n';
  });
  
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${filename}.csv`);
}

// Exportar Plano de Ação
export function exportPlanoAcao(acoes: Acao[]) {
  const headers = {
    eixo: 'Eixo',
    criterio: 'Referência na Portaria',
    requisito_atual: 'Requisito',
    descricao: 'Descrição da Ação',
    responsavel: 'Responsável',
    unidade_responsavel: 'Unidade Responsável',
    prazo_inicial: 'Prazo Inicial',
    prazo_final: 'Prazo Final',
    status: 'Status',
    percentual_execucao: 'Execução',
    observacoes: 'Observações',
  };
  
  exportToCSV(acoes, `plano_de_acao_cnj_${edicaoAtual()}`, headers);
}

// Exportar Indicadores
export function exportIndicadores(indicadores: Indicador[]) {
  const headers = {
    eixo: 'Eixo',
    nome: 'Nome do Indicador',
    descricao: 'Descrição',
    meta: 'Meta',
    valor_atual: 'Valor Atual',
    unidade: 'Unidade de Medida',
    artigo: 'Artigo',
    requisito_atual: 'Requisito',
  };
  
  // Calcular percentual de atingimento
  const dataWithPercentual = indicadores.map(ind => ({
    ...ind,
    percentual_atingimento: ind.meta > 0 ? Math.round((ind.valor_atual / ind.meta) * 100) : 0,
  }));
  
  exportToCSV(dataWithPercentual, `indicadores_cnj_${edicaoAtual()}`, headers);
}

// Gerar Relatório Executivo em HTML para impressão PDF
export function generateRelatorioExecutivo(
  acoes: Acao[],
  indicadores: Indicador[],
  evidencias: Evidencia[]
) {
  const stats = {
    total: acoes.length,
    concluidas: acoes.filter(a => a.status === 'concluida').length,
    emExecucao: acoes.filter(a => a.status === 'em_execucao').length,
    atrasadas: acoes.filter(a => a.status === 'atrasada').length,
    planejadas: acoes.filter(a => a.status === 'planejada').length,
    percentualMedio: acoes.length > 0 
      ? Math.round(acoes.reduce((sum, a) => sum + a.percentual_execucao, 0) / acoes.length)
      : 0,
  };

  const eixos = ['governanca', 'produtividade', 'transparencia', 'tecnologia', 'sustentabilidade'];
  
  const estatisticasPorEixo = eixos.map(eixo => {
    const acoesEixo = acoes.filter(a => a.eixo === eixo);
    return {
      eixo: eixoLabels[eixo] || eixo,
      total: acoesEixo.length,
      concluidas: acoesEixo.filter(a => a.status === 'concluida').length,
      atrasadas: acoesEixo.filter(a => a.status === 'atrasada').length,
      percentual: acoesEixo.length > 0
        ? Math.round(acoesEixo.reduce((sum, a) => sum + a.percentual_execucao, 0) / acoesEixo.length)
        : 0,
    };
  });

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Relatório Executivo - Prêmio CNJ de Qualidade ${edicaoAtual()}</title>
      <style>
        @media print {
          body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .page-break { page-break-before: always; }
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; line-height: 1.6; padding: 40px; }
        .header { text-align: center; border-bottom: 3px solid #1e3a5f; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { color: #1e3a5f; font-size: 28px; margin-bottom: 5px; }
        .header p { color: #666; font-size: 14px; }
        .section { margin-bottom: 30px; }
        .section h2 { color: #1e3a5f; font-size: 18px; border-left: 4px solid #2a5298; padding-left: 10px; margin-bottom: 15px; }
        .stats-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 15px; margin-bottom: 20px; }
        .stat-card { background: #f8f9fa; border-radius: 8px; padding: 15px; text-align: center; }
        .stat-card .value { font-size: 32px; font-weight: bold; color: #1e3a5f; }
        .stat-card .label { font-size: 12px; color: #666; }
        .stat-card.success .value { color: #16a34a; }
        .stat-card.danger .value { color: #dc2626; }
        .stat-card.warning .value { color: #f59e0b; }
        .eixo-table { width: 100%; border-collapse: collapse; margin-top: 15px; }
        .eixo-table th, .eixo-table td { border: 1px solid #ddd; padding: 10px; text-align: center; }
        .eixo-table th { background: #1e3a5f; color: white; font-size: 12px; }
        .eixo-table td { font-size: 13px; }
        .progress-bar { background: #e5e7eb; border-radius: 10px; height: 20px; overflow: hidden; }
        .progress-fill { height: 100%; background: linear-gradient(90deg, #2a5298, #1e3a5f); text-align: center; color: white; font-size: 11px; line-height: 20px; }
        .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 11px; color: #666; }
        .status-badge { display: inline-block; padding: 3px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; }
        .status-concluida { background: #dcfce7; color: #16a34a; }
        .status-em_execucao { background: #dbeafe; color: #2563eb; }
        .status-atrasada { background: #fee2e2; color: #dc2626; }
        .status-planejada { background: #f3f4f6; color: #6b7280; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>🏆 Relatório Executivo</h1>
        <p>Prêmio CNJ de Qualidade ${edicaoAtual()} - Tribunal de Justiça do Estado do Acre</p>
        <p>Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
      </div>
      
      <div class="section">
        <h2>Resumo Geral</h2>
        <div class="stats-grid">
          <div class="stat-card">
            <div class="value">${stats.total}</div>
            <div class="label">Total de Ações</div>
          </div>
          <div class="stat-card success">
            <div class="value">${stats.concluidas}</div>
            <div class="label">Concluídas</div>
          </div>
          <div class="stat-card">
            <div class="value">${stats.emExecucao}</div>
            <div class="label">Em Execução</div>
          </div>
          <div class="stat-card danger">
            <div class="value">${stats.atrasadas}</div>
            <div class="label">Atrasadas</div>
          </div>
          <div class="stat-card warning">
            <div class="value">${stats.percentualMedio}%</div>
            <div class="label">Execução Média</div>
          </div>
        </div>
      </div>
      
      <div class="section">
        <h2>Desempenho por Eixo CNJ</h2>
        <table class="eixo-table">
          <thead>
            <tr>
              <th>Eixo</th>
              <th>Total</th>
              <th>Concluídas</th>
              <th>Atrasadas</th>
              <th>Progresso</th>
            </tr>
          </thead>
          <tbody>
            ${estatisticasPorEixo.map(e => `
              <tr>
                <td><strong>${e.eixo}</strong></td>
                <td>${e.total}</td>
                <td style="color: #16a34a; font-weight: bold;">${e.concluidas}</td>
                <td style="color: ${e.atrasadas > 0 ? '#dc2626' : '#666'}; font-weight: bold;">${e.atrasadas}</td>
                <td>
                  <div class="progress-bar">
                    <div class="progress-fill" style="width: ${e.percentual}%">${e.percentual}%</div>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      
      <div class="section">
        <h2>Indicadores</h2>
        <p>Total de indicadores cadastrados: <strong>${indicadores.length}</strong></p>
        <p>Meta média de atingimento: <strong>${
          indicadores.length > 0
            ? Math.round(indicadores.reduce((sum, i) => sum + (i.meta > 0 ? (i.valor_atual / i.meta) * 100 : 0), 0) / indicadores.length)
            : 0
        }%</strong></p>
      </div>
      
      <div class="section">
        <h2>Evidências</h2>
        <p>Total de evidências cadastradas: <strong>${evidencias.length}</strong></p>
        <p>Evidências validadas: <strong>${evidencias.filter(e => e.status === 'validada').length}</strong></p>
        <p>Evidências pendentes: <strong>${evidencias.filter(e => e.status === 'pendente').length}</strong></p>
      </div>
      
      <div class="footer">
        <p>Tribunal de Justiça do Estado do Acre - TJAC</p>
        <p>Sistema de Gestão do Plano de Ação - Prêmio CNJ de Qualidade ${edicaoAtual()}</p>
      </div>
    </body>
    </html>
  `;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  downloadBlob(blob, `relatorio_executivo_cnj_${edicaoAtual()}.html`);
}

// Gerar Relatório de Indicadores
export function generateRelatorioIndicadores(indicadores: Indicador[]) {
  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Indicadores - Prêmio CNJ de Qualidade ${edicaoAtual()}</title>
      <style>
        @media print {
          body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; line-height: 1.6; padding: 40px; }
        .header { text-align: center; border-bottom: 3px solid #1e3a5f; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { color: #1e3a5f; font-size: 28px; margin-bottom: 5px; }
        .header p { color: #666; font-size: 14px; }
        .indicator-card { background: #f8f9fa; border-radius: 8px; padding: 20px; margin-bottom: 15px; border-left: 4px solid #2a5298; }
        .indicator-card h3 { color: #1e3a5f; margin-bottom: 10px; }
        .indicator-meta { display: flex; gap: 30px; font-size: 14px; }
        .indicator-meta span { display: flex; flex-direction: column; }
        .indicator-meta strong { font-size: 20px; color: #1e3a5f; }
        .progress-bar { background: #e5e7eb; border-radius: 10px; height: 24px; overflow: hidden; margin-top: 10px; }
        .progress-fill { height: 100%; text-align: center; color: white; font-size: 12px; line-height: 24px; font-weight: bold; }
        .progress-fill.good { background: linear-gradient(90deg, #16a34a, #22c55e); }
        .progress-fill.warning { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
        .progress-fill.danger { background: linear-gradient(90deg, #dc2626, #ef4444); }
        .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 11px; color: #666; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📊 Relatório de Indicadores</h1>
        <p>Prêmio CNJ de Qualidade ${edicaoAtual()} - Tribunal de Justiça do Estado do Acre</p>
        <p>Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
      </div>
      
      ${indicadores.map(ind => {
        const percentual = ind.meta > 0 ? Math.round((ind.valor_atual / ind.meta) * 100) : 0;
        const progressClass = percentual >= 80 ? 'good' : percentual >= 50 ? 'warning' : 'danger';
        return `
          <div class="indicator-card">
            <h3>${ind.nome}</h3>
            <p style="color: #666; margin-bottom: 10px;">${ind.descricao}</p>
            <div class="indicator-meta">
              <span>
                Eixo
                <strong>${eixoLabels[ind.eixo] || ind.eixo}</strong>
              </span>
              <span>
                Meta
                <strong>${ind.meta}${ind.unidade === '%' ? '%' : ' ' + ind.unidade}</strong>
              </span>
              <span>
                Valor Atual
                <strong>${ind.valor_atual}${ind.unidade === '%' ? '%' : ' ' + ind.unidade}</strong>
              </span>
              <span>
                Atingimento
                <strong>${percentual}%</strong>
              </span>
            </div>
            <div class="progress-bar">
              <div class="progress-fill ${progressClass}" style="width: ${Math.min(percentual, 100)}%">
                ${percentual}%
              </div>
            </div>
          </div>
        `;
      }).join('')}
      
      <div class="footer">
        <p>Tribunal de Justiça do Estado do Acre - TJAC</p>
        <p>Sistema de Gestão do Plano de Ação - Prêmio CNJ de Qualidade ${edicaoAtual()}</p>
      </div>
    </body>
    </html>
  `;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  downloadBlob(blob, `relatorio_indicadores_cnj_${edicaoAtual()}.html`);
}

// Backup completo em JSON
export function exportBackupJSON(data: {
  acoes: Acao[];
  indicadores: Indicador[];
  evidencias: Evidencia[];
}) {
  const backup = {
    exportDate: new Date().toISOString(),
    version: '1.0',
    system: 'CNJ Plano Radar',
    data,
  };
  
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  downloadBlob(blob, `backup_cnj_${edicaoAtual()}_${new Date().toISOString().split('T')[0]}.json`);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

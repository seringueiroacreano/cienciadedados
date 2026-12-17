import { edicaoAtual } from '@/integrations/gas/transport';
// Exportação da aba "Detalhado" — Prêmio CNJ (edição selecionada)
// Inclui Observações expandidas e dados de evidências vinculadas.

export interface PremioExportItem {
  numero: number;
  setor_responsavel: string;
  eixo: string;
  artigo_inciso: string;
  requisito: string;
  alinea: string | null;
  valor_premio: number | null;
  status: string;
  observacoes: string | null;
  evidencia_nome: string | null;
  evidencia_url: string | null;
  evidencia_link: string | null;
  evidencia_validada: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em Andamento',
  concluido: 'Concluído',
  nao_aplicavel: 'Não Aplicável',
};

function statusLabel(s: string) {
  return STATUS_LABELS[s] || s;
}

function tipoEvidencia(item: PremioExportItem): string {
  const tipos: string[] = [];
  if (item.evidencia_url) tipos.push('Arquivo');
  if (item.evidencia_link) tipos.push('Link');
  return tipos.length ? tipos.join(' + ') : 'Sem evidência';
}

function validacaoLabel(item: PremioExportItem): string {
  if (!item.evidencia_url && !item.evidencia_link) return '—';
  return item.evidencia_validada ? 'Validada' : 'Pendente de validação';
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

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------- Excel (CSV UTF-8 com BOM) ----------
export function exportPremioExcel(items: PremioExportItem[], unidade: string) {
  const BOM = '\uFEFF';
  const headers = [
    'Nº',
    'Setor / Unidade Responsável',
    'Eixo',
    'Artigo/Inciso',
    'Critério/Subcritério (Requisito)',
    'Alínea (Pontuação)',
    'Valor',
    'Status',
    'Observações',
    'Evidência (Nome)',
    'Tipo de Evidência',
    'Link da Evidência',
    'Status de Validação',
  ];

  const escapeCsv = (v: unknown) => {
    let value = String(v ?? '');
    if (value.includes(';') || value.includes('"') || value.includes('\n')) {
      value = `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  let csv = BOM + headers.join(';') + '\n';
  items.forEach((i) => {
    const row = [
      i.numero,
      i.setor_responsavel,
      i.eixo,
      i.artigo_inciso,
      i.requisito,
      i.alinea ?? '',
      i.valor_premio && i.valor_premio > 0 ? i.valor_premio : '',
      statusLabel(i.status),
      i.observacoes ?? '',
      i.evidencia_nome ?? '',
      tipoEvidencia(i),
      i.evidencia_link ?? '',
      validacaoLabel(i),
    ];
    csv += row.map(escapeCsv).join(';') + '\n';
  });

  const sufixo = unidade && unidade !== 'todas' ? `_${unidade.replace(/\s+/g, '_').slice(0, 40)}` : '';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `detalhado_premio_cnj_${edicaoAtual()}${sufixo}.csv`);
}

// ---------- PDF (HTML para impressão) ----------
export function exportPremioPDF(items: PremioExportItem[], unidade: string) {
  const totalPontos = items.reduce((s, i) => s + (i.valor_premio || 0), 0);
  const comEvidencia = items.filter((i) => i.evidencia_url || i.evidencia_link).length;
  const validadas = items.filter((i) => i.evidencia_validada).length;

  const rows = items
    .map((i) => {
      const evidencia = (() => {
        const partes: string[] = [];
        if (i.evidencia_nome) partes.push(`<strong>${esc(i.evidencia_nome)}</strong>`);
        partes.push(`<span class="muted">${esc(tipoEvidencia(i))}</span>`);
        if (i.evidencia_link) partes.push(`<a href="${esc(i.evidencia_link)}">${esc(i.evidencia_link)}</a>`);
        const valida =
          !i.evidencia_url && !i.evidencia_link
            ? ''
            : `<div class="badge ${i.evidencia_validada ? 'ok' : 'pend'}">${esc(validacaoLabel(i))}</div>`;
        return partes.join('<br/>') + valida;
      })();

      return `
        <tr>
          <td class="center">${esc(i.numero)}</td>
          <td>${esc(i.setor_responsavel)}</td>
          <td class="center">${esc(i.eixo)}</td>
          <td>${esc(i.artigo_inciso)}</td>
          <td>${esc(i.requisito)}</td>
          <td>${esc(i.alinea ?? '')}</td>
          <td class="center">${i.valor_premio && i.valor_premio > 0 ? esc(i.valor_premio) : '-'}</td>
          <td class="center"><span class="status status-${esc(i.status)}">${esc(statusLabel(i.status))}</span></td>
          <td class="obs">${esc(i.observacoes ?? '—').replace(/\n/g, '<br/>')}</td>
          <td class="evid">${evidencia}</td>
        </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>Detalhado — Prêmio CNJ de Qualidade ${edicaoAtual()}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #2b2b2b; padding: 16px; }
  .header { border-bottom: 3px solid #8B1A3A; padding-bottom: 12px; margin-bottom: 16px; }
  .header h1 { color: #8B1A3A; font-size: 20px; margin: 0 0 4px; }
  .header p { color: #666; font-size: 12px; margin: 2px 0; }
  .stats { display: flex; gap: 16px; margin: 12px 0 18px; flex-wrap: wrap; }
  .stat { background: #f6f1f3; border-radius: 8px; padding: 8px 14px; }
  .stat .v { font-size: 18px; font-weight: 700; color: #8B1A3A; }
  .stat .l { font-size: 10px; color: #666; text-transform: uppercase; letter-spacing: .04em; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5px; }
  th { background: #8B1A3A; color: #fff; padding: 6px; text-align: left; font-size: 9px; }
  td { border: 1px solid #ddd; padding: 5px 6px; vertical-align: top; }
  td.center { text-align: center; }
  td.obs { max-width: 220px; text-align: justify; white-space: pre-wrap; }
  td.evid { max-width: 160px; word-break: break-word; }
  .muted { color: #888; font-size: 8.5px; }
  a { color: #8B1A3A; word-break: break-all; }
  .badge { display: inline-block; margin-top: 3px; padding: 1px 6px; border-radius: 10px; font-size: 8px; font-weight: 600; }
  .badge.ok { background: #dcfce7; color: #16a34a; }
  .badge.pend { background: #fef9c3; color: #a16207; }
  .status { display: inline-block; padding: 2px 7px; border-radius: 10px; font-size: 8.5px; font-weight: 600; }
  .status-concluido { background: #dcfce7; color: #16a34a; }
  .status-em_andamento { background: #dbeafe; color: #2563eb; }
  .status-pendente { background: #f3f4f6; color: #6b7280; }
  .status-nao_aplicavel { background: #f3f4f6; color: #9ca3af; }
  .footer { margin-top: 18px; padding-top: 10px; border-top: 1px solid #ddd; font-size: 10px; color: #777; text-align: center; }
</style>
</head>
<body>
  <div class="header">
    <h1>Detalhado — Prêmio CNJ de Qualidade ${edicaoAtual()}</h1>
    <p>Tribunal de Justiça do Estado do Acre — TJAC</p>
    <p>Unidade: <strong>${esc(unidade === 'todas' ? 'Todas as Unidades' : unidade)}</strong></p>
    <p>Gerado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
  </div>
  <div class="stats">
    <div class="stat"><div class="v">${items.length}</div><div class="l">Itens</div></div>
    <div class="stat"><div class="v">${totalPontos}</div><div class="l">Pontuação Total</div></div>
    <div class="stat"><div class="v">${comEvidencia}</div><div class="l">Com Evidência</div></div>
    <div class="stat"><div class="v">${validadas}</div><div class="l">Evidências Validadas</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Nº</th>
        <th>Setor / Unidade</th>
        <th>Eixo</th>
        <th>Artigo/Inciso</th>
        <th>Critério/Subcritério</th>
        <th>Alínea (Pontuação)</th>
        <th>Valor</th>
        <th>Status</th>
        <th>Observações</th>
        <th>Evidência</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="footer">
    Sistema de Gestão do Plano de Ação — Prêmio CNJ de Qualidade ${edicaoAtual()} · TJAC
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) {
    // Fallback: download como arquivo HTML
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    downloadBlob(blob, `detalhado_premio_cnj_${edicaoAtual()}.html`);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

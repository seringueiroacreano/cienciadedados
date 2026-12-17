import { edicaoAtual } from '@/integrations/gas/transport';
import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Loader2, FileText, FileSpreadsheet, Download } from 'lucide-react';
import { MultiSelectFilter } from '@/components/ui/multi-select-filter';
import type { Acao, Indicador, Evidencia } from '@/types/cnj';
import { EIXO_LABELS, STATUS_LABELS } from '@/types/cnj';
import { exportPlanoAcao, generateRelatorioExecutivo, exportBackupJSON } from '@/lib/exportUtils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  acoes: Acao[];
  indicadores?: Indicador[];
  evidencias?: Evidencia[];
  exportType?: 'pdf' | 'csv' | 'executivo' | 'backup';
}

const EIXO_LABEL_MAP: Record<string, string> = {
  governanca: 'Governança',
  produtividade: 'Produtividade',
  transparencia: 'Transparência',
  tecnologia: 'Dados e Tecnologia',
};

const STATUS_LABEL_MAP: Record<string, string> = {
  planejada: 'Planejada',
  em_execucao: 'Em Execução',
  concluida: 'Concluída',
  atrasada: 'Atrasada',
};

export function ExportPlanoAcaoPdfDialog({ open, onOpenChange, acoes, indicadores = [], evidencias = [], exportType = 'pdf' }: Props) {
  const [selectedEixos, setSelectedEixos] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedUnidades, setSelectedUnidades] = useState<string[]>([]);
  const [selectedResponsaveis, setSelectedResponsaveis] = useState<string[]>([]);
  const [selectedReferencias, setSelectedReferencias] = useState<string[]>([]);
  const [execRange, setExecRange] = useState<[number, number]>([0, 100]);
  const [exporting, setExporting] = useState(false);

  const unidades = useMemo(() => {
    const set = new Set(acoes.map(a => a.unidade_responsavel).filter(Boolean));
    return Array.from(set).sort();
  }, [acoes]);

  const responsaveis = useMemo(() => {
    const set = new Set(acoes.map(a => a.responsavel).filter(Boolean));
    return Array.from(set).sort();
  }, [acoes]);

  const referencias = useMemo(() => {
    const set = new Set(acoes.map(a => a.criterio).filter(Boolean));
    return Array.from(set).sort();
  }, [acoes]);

  const eixoOptions = Object.entries(EIXO_LABELS).map(([k, v]) => ({ value: k, label: v }));
  const statusOptions = Object.entries(STATUS_LABELS).map(([k, v]) => ({ value: k, label: v }));
  const unidadeOptions = unidades.map(u => ({ value: u, label: u }));
  const responsavelOptions = responsaveis.map(r => ({ value: r, label: r }));
  const referenciaOptions = referencias.map(r => ({ value: r, label: r }));

  const filteredAcoes = useMemo(() => {
    return acoes.filter(a => {
      if (selectedEixos.length > 0 && !selectedEixos.includes(a.eixo)) return false;
      if (selectedStatus.length > 0 && !selectedStatus.includes(a.status)) return false;
      if (selectedUnidades.length > 0 && !selectedUnidades.includes(a.unidade_responsavel)) return false;
      if (selectedResponsaveis.length > 0 && !selectedResponsaveis.includes(a.responsavel)) return false;
      if (selectedReferencias.length > 0 && !selectedReferencias.includes(a.criterio)) return false;
      if (a.percentual_execucao < execRange[0] || a.percentual_execucao > execRange[1]) return false;
      return true;
    });
  }, [acoes, selectedEixos, selectedStatus, selectedUnidades, selectedResponsaveis, selectedReferencias, execRange]);

  const handleExport = () => {
    setExporting(true);
    try {
      const filters = { selectedEixos, selectedStatus, selectedUnidades, selectedResponsaveis, selectedReferencias, execRange };
      switch (exportType) {
        case 'pdf':
          generatePlanoAcaoPDF(filteredAcoes, filters);
          break;
        case 'csv':
          exportPlanoAcao(filteredAcoes);
          break;
        case 'executivo':
          generateRelatorioExecutivo(filteredAcoes, indicadores, evidencias);
          break;
        case 'backup':
          exportBackupJSON({ acoes: filteredAcoes, indicadores, evidencias });
          break;
      }
    } finally {
      setExporting(false);
      onOpenChange(false);
    }
  };

  const clearAllFilters = () => {
    setSelectedEixos([]);
    setSelectedStatus([]);
    setSelectedUnidades([]);
    setSelectedResponsaveis([]);
    setSelectedReferencias([]);
    setExecRange([0, 100]);
  };

  const hasFilters = selectedEixos.length > 0 || selectedStatus.length > 0 || selectedUnidades.length > 0 || selectedResponsaveis.length > 0 || selectedReferencias.length > 0 || execRange[0] > 0 || execRange[1] < 100;

  const filterDescription = () => {
    const parts: string[] = [];
    if (selectedReferencias.length > 0) parts.push('Referência: ' + selectedReferencias.join(', '));
    if (selectedEixos.length > 0) parts.push('Eixo: ' + selectedEixos.map(e => EIXO_LABEL_MAP[e] || e).join(', '));
    if (selectedStatus.length > 0) parts.push('Status: ' + selectedStatus.map(s => STATUS_LABEL_MAP[s] || s).join(', '));
    if (selectedUnidades.length > 0) parts.push('Unidade: ' + selectedUnidades.join(', '));
    if (selectedResponsaveis.length > 0) parts.push('Responsável: ' + selectedResponsaveis.join(', '));
    if (execRange[0] > 0 || execRange[1] < 100) parts.push('Execução: ' + execRange[0] + '% - ' + execRange[1] + '%');
    return parts.length > 0 ? parts.join(' | ') : 'Todos os registros';
  };

  const titleMap: Record<string, string> = {
    pdf: 'Exportar Plano de Ação em PDF',
    csv: 'Exportar Plano de Ação (Excel/CSV)',
    executivo: 'Relatório Executivo (HTML/PDF)',
    backup: 'Backup Completo (JSON)',
  };

  const buttonLabelMap: Record<string, string> = {
    pdf: 'Gerar PDF',
    csv: 'Exportar CSV',
    executivo: 'Gerar Relatório',
    backup: 'Exportar Backup',
  };

  const iconMap: Record<string, React.ReactNode> = {
    pdf: <FileText className="w-4 h-4 mr-2" />,
    csv: <FileSpreadsheet className="w-4 h-4 mr-2" />,
    executivo: <FileText className="w-4 h-4 mr-2" />,
    backup: <Download className="w-4 h-4 mr-2" />,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            {titleMap[exportType]}
          </DialogTitle>
          <DialogDescription>
            Selecione os filtros desejados antes de gerar o relatório. Você pode selecionar múltiplos valores.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Referência na Portaria</Label>
            <MultiSelectFilter
              options={referenciaOptions}
              selected={selectedReferencias}
              onChange={setSelectedReferencias}
              placeholder="Todas as Referências"
            />
          </div>

          <div className="space-y-2">
            <Label>Eixo</Label>
            <MultiSelectFilter
              options={eixoOptions}
              selected={selectedEixos}
              onChange={setSelectedEixos}
              placeholder="Todos os Eixos"
            />
          </div>

          <div className="space-y-2">
            <Label>Status</Label>
            <MultiSelectFilter
              options={statusOptions}
              selected={selectedStatus}
              onChange={setSelectedStatus}
              placeholder="Todos os Status"
            />
          </div>

          <div className="space-y-2">
            <Label>Unidade Responsável</Label>
            <MultiSelectFilter
              options={unidadeOptions}
              selected={selectedUnidades}
              onChange={setSelectedUnidades}
              placeholder="Todas as Unidades"
            />
          </div>

          <div className="space-y-2">
            <Label>Responsável</Label>
            <MultiSelectFilter
              options={responsavelOptions}
              selected={selectedResponsaveis}
              onChange={setSelectedResponsaveis}
              placeholder="Todos os Responsáveis"
            />
          </div>

          <div className="space-y-2">
            <Label>Faixa de Execução: {execRange[0]}% — {execRange[1]}%</Label>
            <Slider
              min={0}
              max={100}
              step={5}
              value={execRange}
              onValueChange={(v) => setExecRange(v as [number, number])}
              className="mt-2"
            />
          </div>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearAllFilters} className="text-xs">
              Limpar todos os filtros
            </Button>
          )}

          <div className="bg-muted rounded-lg p-3 text-sm">
            <p className="text-muted-foreground">Filtro aplicado: <strong>{filterDescription()}</strong></p>
            <p className="text-muted-foreground mt-1">{filteredAcoes.length} ação(ões) serão exportadas.</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleExport} disabled={exporting || filteredAcoes.length === 0}>
            {exporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : iconMap[exportType]}
            {buttonLabelMap[exportType]} ({filteredAcoes.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const esc = (s: string | null | undefined): string =>
  (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function generatePlanoAcaoPDF(
  acoes: Acao[],
  filters: { selectedEixos: string[]; selectedStatus: string[]; selectedUnidades: string[]; selectedResponsaveis: string[]; selectedReferencias: string[]; execRange: [number, number] }
) {
  const filterParts: string[] = [];
  if (filters.selectedReferencias.length > 0) filterParts.push('Referência: ' + filters.selectedReferencias.join(', '));
  if (filters.selectedEixos.length > 0) filterParts.push('Eixo: ' + filters.selectedEixos.map(e => EIXO_LABEL_MAP[e] || e).join(', '));
  if (filters.selectedStatus.length > 0) filterParts.push('Status: ' + filters.selectedStatus.map(s => STATUS_LABEL_MAP[s] || s).join(', '));
  if (filters.selectedUnidades.length > 0) filterParts.push('Unidade: ' + filters.selectedUnidades.join(', '));
  if (filters.selectedResponsaveis.length > 0) filterParts.push('Responsável: ' + filters.selectedResponsaveis.join(', '));
  if (filters.execRange[0] > 0 || filters.execRange[1] < 100) filterParts.push('Execução: ' + filters.execRange[0] + '% - ' + filters.execRange[1] + '%');
  const filterText = filterParts.length > 0 ? filterParts.join(' \u2022 ') : 'Sem filtros aplicados';

  const eixoLabelsLocal: Record<string, string> = {
    governanca: 'Governança', produtividade: 'Produtividade', transparencia: 'Transparência', tecnologia: 'Dados e Tecnologia',
  };
  const statusLabelsLocal: Record<string, string> = {
    planejada: 'Planejada', em_execucao: 'Em Execução', concluida: 'Concluída', atrasada: 'Atrasada',
  };

  const statusColor: Record<string, string> = {
    concluida: '#16a34a', em_execucao: '#2563eb', atrasada: '#dc2626', planejada: '#6b7280',
  };
  const statusBg: Record<string, string> = {
    concluida: '#dcfce7', em_execucao: '#dbeafe', atrasada: '#fee2e2', planejada: '#f3f4f6',
  };

  const grouped: Record<string, Acao[]> = {};
  acoes.forEach(a => {
    const label = eixoLabelsLocal[a.eixo] || a.eixo;
    if (!grouped[label]) grouped[label] = [];
    grouped[label].push(a);
  });

  const eixoColor: Record<string, string> = {
    'Governança': '#1e3a5f', 'Produtividade': '#0f766e', 'Transparência': '#7c3aed', 'Dados e Tecnologia': '#c2410c',
  };

  const stats = {
    total: acoes.length,
    concluidas: acoes.filter(a => a.status === 'concluida').length,
    emExecucao: acoes.filter(a => a.status === 'em_execucao').length,
    atrasadas: acoes.filter(a => a.status === 'atrasada').length,
    planejadas: acoes.filter(a => a.status === 'planejada').length,
    percentualMedio: acoes.length > 0 ? Math.round(acoes.reduce((s, a) => s + a.percentual_execucao, 0) / acoes.length) : 0,
  };

  const formatDate = (d: string) => {
    try { return new Date(d).toLocaleDateString('pt-BR'); } catch { return d; }
  };

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Plano de Ação - Prêmio CNJ de Qualidade ${edicaoAtual()}</title>
<style>
@page { size: A4 landscape; margin: 15mm 12mm; }
@media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } .no-break { page-break-inside: avoid; } .page-break { page-break-before: always; } }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; color: #1a1a1a; line-height: 1.5; font-size: 10pt; text-align: justify; }
.cover { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 90vh; text-align: center; }
.cover h1 { font-size: 28pt; color: #1e3a5f; margin-bottom: 6px; letter-spacing: -0.5px; }
.cover h2 { font-size: 16pt; color: #2a5298; font-weight: 400; margin-bottom: 30px; }
.cover .meta { color: #666; font-size: 11pt; margin-top: 10px; }
.cover .filter-info { background: #f0f4f8; border-radius: 8px; padding: 12px 24px; margin-top: 24px; font-size: 10pt; color: #333; max-width: 700px; }
.cover .line { width: 80px; height: 4px; background: linear-gradient(90deg, #1e3a5f, #2a5298); border-radius: 2px; margin: 20px auto; }
.summary-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin: 20px 0; }
.summary-card { background: #f8f9fa; border-radius: 6px; padding: 12px; text-align: center; border-top: 3px solid #1e3a5f; }
.summary-card.success { border-top-color: #16a34a; } .summary-card.danger { border-top-color: #dc2626; } .summary-card.info { border-top-color: #2563eb; } .summary-card.muted { border-top-color: #9ca3af; }
.summary-card .val { font-size: 22pt; font-weight: 700; line-height: 1.2; }
.summary-card .lbl { font-size: 8pt; color: #666; text-transform: uppercase; letter-spacing: 0.5px; }
.section-title { font-size: 13pt; font-weight: 700; color: #fff; padding: 8px 14px; border-radius: 4px; margin: 20px 0 10px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 8.5pt; }
th { background: #1e3a5f; color: #fff; padding: 6px 8px; text-align: left; font-weight: 600; font-size: 7.5pt; text-transform: uppercase; letter-spacing: 0.3px; }
td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; text-align: justify; }
tr:nth-child(even) { background: #f9fafb; }
.status-badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 7.5pt; font-weight: 600; white-space: nowrap; }
.progress-bar { background: #e5e7eb; border-radius: 6px; height: 14px; overflow: hidden; min-width: 60px; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #2a5298, #1e3a5f); text-align: center; color: #fff; font-size: 7pt; line-height: 14px; font-weight: 600; }
.footer { text-align: center; padding-top: 16px; margin-top: 30px; border-top: 2px solid #1e3a5f; font-size: 8pt; color: #666; }
.footer strong { color: #1e3a5f; }
</style>
</head>
<body>
<div class="cover">
  <div class="line"></div>
  <h1>Plano de Ação</h1>
  <h2>Prêmio CNJ de Qualidade ${edicaoAtual()}</h2>
  <div class="line"></div>
  <p class="meta">Tribunal de Justiça do Estado do Acre — TJAC</p>
  <p class="meta">Gerado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
  <div class="filter-info">📋 ${filterText}</div>
</div>
<div class="page-break"></div>
<h2 style="color:#1e3a5f; font-size:14pt; margin-bottom:6px;">Resumo Geral</h2>
<div class="summary-grid">
  <div class="summary-card"><div class="val" style="color:#1e3a5f;">${stats.total}</div><div class="lbl">Total de Ações</div></div>
  <div class="summary-card success"><div class="val" style="color:#16a34a;">${stats.concluidas}</div><div class="lbl">Concluídas</div></div>
  <div class="summary-card info"><div class="val" style="color:#2563eb;">${stats.emExecucao}</div><div class="lbl">Em Execução</div></div>
  <div class="summary-card danger"><div class="val" style="color:#dc2626;">${stats.atrasadas}</div><div class="lbl">Atrasadas</div></div>
  <div class="summary-card muted"><div class="val" style="color:#6b7280;">${stats.planejadas}</div><div class="lbl">Planejadas</div></div>
</div>
<div style="background:#f0f4f8; border-radius:6px; padding:12px; text-align:center; margin-bottom:20px;">
  <span style="font-size:11pt; font-weight:700; color:#1e3a5f;">Execução Média: ${stats.percentualMedio}%</span>
  <div class="progress-bar" style="height:18px; margin-top:6px; max-width:400px; margin-left:auto; margin-right:auto;">
    <div class="progress-fill" style="width:${stats.percentualMedio}%; line-height:18px; font-size:9pt;">${stats.percentualMedio}%</div>
  </div>
</div>
${Object.entries(grouped).map(([eixo, items]) => {
  const color = eixoColor[eixo] || '#1e3a5f';
  const eixoStats = {
    total: items.length,
    concluidas: items.filter(a => a.status === 'concluida').length,
    avg: items.length > 0 ? Math.round(items.reduce((s, a) => s + a.percentual_execucao, 0) / items.length) : 0,
  };
  return `
<div class="no-break">
  <div class="section-title" style="background:${color};">
    ${eixo} — ${eixoStats.total} ações (${eixoStats.concluidas} concluídas, execução média: ${eixoStats.avg}%)
  </div>
  <table>
    <thead><tr>
      <th style="width:5%;">Nº</th><th style="width:10%;">Referência</th><th style="width:28%;">Descrição da Ação</th>
      <th style="width:14%;">Unidade</th><th style="width:10%;">Responsável</th><th style="width:8%;">Prazo Inicial</th>
      <th style="width:8%;">Prazo Final</th><th style="width:7%;">Status</th><th style="width:10%;">Execução</th>
    </tr></thead>
    <tbody>
      ${items.map((a, i) => `
      <tr class="no-break">
        <td style="text-align:center;">${i + 1}</td>
        <td>${esc(a.criterio)}${a.artigo ? ` (${esc(a.artigo)})` : ''}</td>
        <td>${esc(a.descricao)}${a.observacoes ? `<br/><em style="color:#888; font-size:7.5pt;">${esc(a.observacoes)}</em>` : ''}</td>
        <td>${esc(a.unidade_responsavel)}</td>
        <td>${esc(a.responsavel)}</td>
        <td style="text-align:center; white-space:nowrap;">${formatDate(a.prazo_inicial)}</td>
        <td style="text-align:center; white-space:nowrap;">${formatDate(a.prazo_final)}</td>
        <td style="text-align:center;">
          <span class="status-badge" style="background:${statusBg[a.status] || '#f3f4f6'}; color:${statusColor[a.status] || '#666'};">
            ${statusLabelsLocal[a.status] || a.status}
          </span>
        </td>
        <td>
          <div class="progress-bar"><div class="progress-fill" style="width:${a.percentual_execucao}%;">${a.percentual_execucao}%</div></div>
        </td>
      </tr>`).join('')}
    </tbody>
  </table>
</div>`;
}).join('')}
<div class="footer">
  <strong>Tribunal de Justiça do Estado do Acre — TJAC</strong><br/>
  Sistema de Gestão do Plano de Ação — Prêmio CNJ de Qualidade ${edicaoAtual()}<br/>
  Documento gerado automaticamente em ${new Date().toLocaleDateString('pt-BR')}
</div>
</body>
</html>`;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onload = () => {
      setTimeout(() => printWindow.print(), 300);
    };
  }
}

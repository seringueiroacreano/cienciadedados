import { edicaoAtual } from '@/integrations/gas/transport';
import type { AgendaEvent } from '@/pages/Agenda';

const esc = (s: string | null | undefined): string =>
  (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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

export function generateRelatorioReunioes(events: AgendaEvent[]) {
  const sorted = [...events].sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );

  const now = new Date();
  const realizadas = sorted.filter((e) => new Date(e.end_time) < now);
  const agendadas = sorted.filter((e) => new Date(e.end_time) >= now);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('pt-BR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const renderEventRow = (ev: AgendaEvent) => {
    const start = new Date(ev.start_time);
    const end = new Date(ev.end_time);
    const isPast = end < now;
    const statusLabel = isPast ? 'Realizada' : 'Agendada';
    const statusClass = isPast ? 'status-realizada' : 'status-agendada';

    return `
      <tr>
        <td style="border-left: 4px solid ${esc(ev.color) || '#3b82f6'}; padding-left: 12px;">
          <strong>${esc(ev.title)}</strong>
        </td>
        <td>${start.toLocaleDateString('pt-BR')}</td>
        <td>${ev.all_day ? 'Dia inteiro' : `${formatTime(ev.start_time)} – ${formatTime(ev.end_time)}`}</td>
        <td>${esc(ev.location) || '—'}</td>
        <td><span class="${statusClass}">${statusLabel}</span></td>
      </tr>
    `;
  };

  const renderEventCard = (ev: AgendaEvent) => {
    const isPast = new Date(ev.end_time) < now;
    return `
      <div class="event-card" style="border-left-color: ${esc(ev.color) || '#3b82f6'};">
        <div class="event-header">
          <h3>${esc(ev.title)}</h3>
          <span class="${isPast ? 'status-realizada' : 'status-agendada'}">${isPast ? '✅ Realizada' : '📅 Agendada'}</span>
        </div>
        <div class="event-meta">
          <span>📆 ${formatDate(ev.start_time)}</span>
          <span>🕐 ${ev.all_day ? 'Dia inteiro' : `${formatTime(ev.start_time)} – ${formatTime(ev.end_time)}`}</span>
          ${ev.location ? `<span>📍 ${esc(ev.location)}</span>` : ''}
          ${ev.meeting_link ? `<span>🔗 <a href="${esc(ev.meeting_link)}">${esc(ev.meeting_link)}</a></span>` : ''}
        </div>
        ${ev.description ? `<div class="event-description">${esc(ev.description).replace(/\n/g, '<br>')}</div>` : ''}
      </div>
    `;
  };

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Reuniões - Prêmio CNJ de Qualidade ${edicaoAtual()}</title>
      <style>
        @media print {
          body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .page-break { page-break-before: always; }
        }
        @page { size: A4 portrait; margin: 20mm; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; line-height: 1.6; padding: 40px; }

        .header { text-align: center; border-bottom: 3px solid #1e3a5f; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { color: #1e3a5f; font-size: 26px; margin-bottom: 4px; }
        .header p { color: #666; font-size: 13px; }

        .section { margin-bottom: 30px; }
        .section h2 { color: #1e3a5f; font-size: 17px; border-left: 4px solid #2a5298; padding-left: 10px; margin-bottom: 15px; }

        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 25px; }
        .stat-card { background: #f8f9fa; border-radius: 8px; padding: 16px; text-align: center; border-top: 3px solid #1e3a5f; }
        .stat-card .value { font-size: 32px; font-weight: bold; color: #1e3a5f; }
        .stat-card .label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.5px; }
        .stat-card.green { border-top-color: #16a34a; }
        .stat-card.green .value { color: #16a34a; }
        .stat-card.blue { border-top-color: #2563eb; }
        .stat-card.blue .value { color: #2563eb; }
        .stat-card.amber { border-top-color: #f59e0b; }
        .stat-card.amber .value { color: #f59e0b; }

        .summary-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
        .summary-table th { background: #1e3a5f; color: white; padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
        .summary-table td { padding: 10px 12px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
        .summary-table tr:hover { background: #f9fafb; }

        .status-realizada { display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; background: #dcfce7; color: #16a34a; }
        .status-agendada { display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; background: #dbeafe; color: #2563eb; }

        .event-card { background: #fafbfc; border-radius: 8px; padding: 18px; margin-bottom: 14px; border-left: 4px solid #3b82f6; }
        .event-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
        .event-header h3 { color: #1e3a5f; font-size: 15px; margin: 0; }
        .event-meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: #6b7280; margin-bottom: 8px; }
        .event-meta a { color: #2563eb; text-decoration: none; }
        .event-description { background: #ffffff; border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px; font-size: 12px; color: #4b5563; line-height: 1.7; margin-top: 8px; text-align: justify; }

        .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 2px solid #1e3a5f; font-size: 11px; color: #666; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📋 Relatório Executivo de Reuniões</h1>
        <p>Prêmio CNJ de Qualidade ${edicaoAtual()} – Tribunal de Justiça do Estado do Acre</p>
        <p>Gerado em: ${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR')}</p>
      </div>

      <div class="section">
        <h2>Resumo Geral</h2>
        <div class="stats-grid">
          <div class="stat-card">
            <div class="value">${sorted.length}</div>
            <div class="label">Total de Reuniões</div>
          </div>
          <div class="stat-card green">
            <div class="value">${realizadas.length}</div>
            <div class="label">Realizadas</div>
          </div>
          <div class="stat-card blue">
            <div class="value">${agendadas.length}</div>
            <div class="label">Agendadas</div>
          </div>
          <div class="stat-card amber">
            <div class="value">${sorted.filter(e => e.meeting_link).length}</div>
            <div class="label">Com Link Virtual</div>
          </div>
        </div>
      </div>

      <div class="section">
        <h2>Quadro Resumo</h2>
        <table class="summary-table">
          <thead>
            <tr>
              <th>Reunião</th>
              <th>Data</th>
              <th>Horário</th>
              <th>Local</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${sorted.map(renderEventRow).join('')}
          </tbody>
        </table>
      </div>

      ${realizadas.length > 0 ? `
        <div class="section page-break">
          <h2>✅ Reuniões Realizadas (${realizadas.length})</h2>
          ${realizadas.map(renderEventCard).join('')}
        </div>
      ` : ''}

      ${agendadas.length > 0 ? `
        <div class="section ${realizadas.length > 0 ? 'page-break' : ''}">
          <h2>📅 Reuniões Agendadas (${agendadas.length})</h2>
          ${agendadas.map(renderEventCard).join('')}
        </div>
      ` : ''}

      <div class="footer">
        <p><strong>Tribunal de Justiça do Estado do Acre – TJAC</strong></p>
        <p>Sistema de Gestão do Plano de Ação – Prêmio CNJ de Qualidade ${edicaoAtual()}</p>
      </div>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
  } else {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    downloadBlob(blob, `relatorio_reunioes_cnj_${edicaoAtual()}.html`);
  }
}

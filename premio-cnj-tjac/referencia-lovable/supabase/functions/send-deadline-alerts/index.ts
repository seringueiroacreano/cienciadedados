import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from 'npm:resend@2.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY');

    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY não configurada');
    }

    const resend = new Resend(resendApiKey);
    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

    // --- Authorization: allow scheduled cron / internal callers using the
    // service-role key, or an authenticated administrator. ---
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace('Bearer ', '').trim();
    let authorized = false;
    if (token && token === supabaseServiceRoleKey) {
      authorized = true;
    } else if (token) {
      const authClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: userData } = await authClient.auth.getUser();
      if (userData?.user) {
        const { data: adminRole } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', userData.user.id)
          .eq('role', 'administrador')
          .maybeSingle();
        if (adminRole) authorized = true;
      }
    }
    if (!authorized) {
      return new Response(
        JSON.stringify({ error: 'Não autorizado' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Buscar ações com prazo próximo (5 dias) ou atrasadas
    const today = new Date();
    const fiveDaysLater = new Date(today);
    fiveDaysLater.setDate(fiveDaysLater.getDate() + 5);

    const { data: acoes, error: acoesError } = await supabase
      .from('acoes')
      .select('*')
      .neq('status', 'concluida')
      .lte('prazo_final', fiveDaysLater.toISOString().split('T')[0]);

    if (acoesError) throw acoesError;

    if (!acoes || acoes.length === 0) {
      return new Response(
        JSON.stringify({ message: 'Nenhuma ação com prazo próximo' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Buscar usuários que devem receber alertas (admins e gestores)
    const { data: usersWithRoles, error: usersError } = await supabase
      .from('user_roles')
      .select('user_id, role')
      .in('role', ['administrador', 'gestor_unidade']);

    if (usersError) throw usersError;

    // Buscar perfis dos usuários
    const userIds = usersWithRoles?.map(u => u.user_id) || [];
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('user_id, nome, email, unidade, notification_preferences')
      .in('user_id', userIds);

    if (profilesError) throw profilesError;

    // Categorizar ações
    const acoesAtrasadas = acoes.filter(a => new Date(a.prazo_final) < today);
    const acoesProximas = acoes.filter(a => new Date(a.prazo_final) >= today);

    // Criar notificações no banco
    const notifications = [];
    const emailsSent = [];

    for (const profile of profiles || []) {
      const userRole = usersWithRoles?.find(u => u.user_id === profile.user_id);
      const prefs = profile.notification_preferences || { email_alerts: true, deadline_alerts: true };

      // Filtrar ações relevantes (para gestores, apenas da sua unidade)
      let relevantAcoes = acoes;
      if (userRole?.role === 'gestor_unidade' && profile.unidade) {
        relevantAcoes = acoes.filter(a => a.unidade_responsavel === profile.unidade);
      }

      if (relevantAcoes.length === 0) continue;

      const atrasadasUser = relevantAcoes.filter(a => new Date(a.prazo_final) < today);
      const proximasUser = relevantAcoes.filter(a => new Date(a.prazo_final) >= today);

      // Criar notificação no sistema
      for (const acao of atrasadasUser) {
        notifications.push({
          user_id: profile.user_id,
          title: 'Ação Atrasada',
          message: `A ação "${acao.descricao.substring(0, 50)}..." está atrasada desde ${new Date(acao.prazo_final).toLocaleDateString('pt-BR')}.`,
          type: 'deadline',
          related_acao_id: acao.id,
          action_url: '/plano-de-acao',
        });
      }

      for (const acao of proximasUser) {
        const diasRestantes = Math.ceil((new Date(acao.prazo_final).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        notifications.push({
          user_id: profile.user_id,
          title: 'Prazo Próximo',
          message: `A ação "${acao.descricao.substring(0, 50)}..." vence em ${diasRestantes} dia(s).`,
          type: 'warning',
          related_acao_id: acao.id,
          action_url: '/plano-de-acao',
        });
      }

      // Enviar email se habilitado
      if (prefs.email_alerts && prefs.deadline_alerts && (atrasadasUser.length > 0 || proximasUser.length > 0)) {
        try {
          await resend.emails.send({
            from: 'Sistema CNJ <noreply@resend.dev>',
            to: [profile.email],
            subject: `[Alerta] ${atrasadasUser.length > 0 ? `${atrasadasUser.length} ação(ões) atrasada(s)` : `${proximasUser.length} ação(ões) com prazo próximo`}`,
            html: `
              <!DOCTYPE html>
              <html>
              <head>
                <meta charset="utf-8">
                <style>
                  body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }
                  .container { max-width: 600px; margin: 0 auto; background: white; }
                  .header { background: ${atrasadasUser.length > 0 ? '#dc2626' : '#f59e0b'}; color: white; padding: 20px; text-align: center; }
                  .content { padding: 20px; }
                  .action-card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin: 10px 0; }
                  .atrasada { border-left: 4px solid #dc2626; }
                  .proxima { border-left: 4px solid #f59e0b; }
                  .button { display: inline-block; background: #2a5298; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header">
                    <h2>⚠️ Alerta de Prazos</h2>
                  </div>
                  <div class="content">
                    <p>Olá, ${profile.nome}!</p>
                    
                    ${atrasadasUser.length > 0 ? `
                      <h3 style="color: #dc2626;">🔴 Ações Atrasadas (${atrasadasUser.length})</h3>
                      ${atrasadasUser.map(a => `
                        <div class="action-card atrasada">
                          <strong>${a.descricao.substring(0, 80)}...</strong>
                          <p style="margin: 5px 0; font-size: 14px;">Prazo: ${new Date(a.prazo_final).toLocaleDateString('pt-BR')} | Unidade: ${a.unidade_responsavel}</p>
                        </div>
                      `).join('')}
                    ` : ''}
                    
                    ${proximasUser.length > 0 ? `
                      <h3 style="color: #f59e0b;">🟡 Prazos Próximos (${proximasUser.length})</h3>
                      ${proximasUser.map(a => {
                        const dias = Math.ceil((new Date(a.prazo_final).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                        return `
                          <div class="action-card proxima">
                            <strong>${a.descricao.substring(0, 80)}...</strong>
                            <p style="margin: 5px 0; font-size: 14px;">Vence em ${dias} dia(s) | Unidade: ${a.unidade_responsavel}</p>
                          </div>
                        `;
                      }).join('')}
                    ` : ''}
                    
                    <p style="text-align: center; margin-top: 20px;">
                      <a href="https://cnj-plano-radar.lovable.app/plano-de-acao" class="button" style="color: white;">Acessar o Sistema</a>
                    </p>
                  </div>
                </div>
              </body>
              </html>
            `,
          });
          emailsSent.push(profile.email);
        } catch (emailError) {
          console.error('Error sending email to', profile.email, emailError);
        }
      }
    }

    // Inserir notificações no banco
    if (notifications.length > 0) {
      const { error: notifError } = await supabase
        .from('notifications')
        .insert(notifications);
      
      if (notifError) console.error('Error inserting notifications:', notifError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        notifications_created: notifications.length,
        emails_sent: emailsSent.length,
        acoes_atrasadas: acoesAtrasadas.length,
        acoes_proximas: acoesProximas.length,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in send-deadline-alerts:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

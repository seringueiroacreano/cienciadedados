import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from 'npm:resend@2.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface WelcomeEmailRequest {
  email: string;
  nome: string;
  role: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- Authorization: allow internal service-role callers (e.g. create-user)
    // or an authenticated administrator. Blocks anonymous/public abuse. ---
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace('Bearer ', '').trim();

    let authorized = false;
    if (token && token === serviceRoleKey) {
      authorized = true;
    } else if (token) {
      const authClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: userData } = await authClient.auth.getUser();
      if (userData?.user) {
        const admin = createClient(supabaseUrl, serviceRoleKey);
        const { data: adminRole } = await admin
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

    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY não configurada');
    }

    const resend = new Resend(resendApiKey);
    const { email, nome, role }: WelcomeEmailRequest = await req.json();

    if (!email || !nome) {
      return new Response(
        JSON.stringify({ error: 'Email e nome são obrigatórios' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const roleLabel = role === 'administrador' ? 'Administrador' : 'Gestor de Unidade';
    const appUrl = 'https://cnj-plano-radar.lovable.app';

    const emailResponse = await resend.emails.send({
      from: 'Sistema CNJ <noreply@resend.dev>',
      to: [email],
      subject: 'Bem-vindo ao Sistema de Gestão do Prêmio CNJ de Qualidade 2026',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
            .container { max-width: 600px; margin: 0 auto; background: white; }
            .header { background: linear-gradient(135deg, #1e3a5f 0%, #2a5298 100%); color: white; padding: 30px; text-align: center; }
            .header h1 { margin: 0; font-size: 24px; }
            .content { padding: 30px; }
            .highlight { background: #f0f7ff; border-left: 4px solid #2a5298; padding: 15px; margin: 20px 0; }
            .button { display: inline-block; background: #2a5298; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🏆 Sistema de Gestão</h1>
              <p style="margin: 10px 0 0 0; opacity: 0.9;">Prêmio CNJ de Qualidade 2026</p>
            </div>
            <div class="content">
              <h2>Olá, ${nome}!</h2>
              <p>Você foi cadastrado no <strong>Sistema de Gestão do Plano de Ação</strong> para o Prêmio CNJ de Qualidade 2026 do Tribunal de Justiça do Estado do Acre.</p>
              
              <div class="highlight">
                <strong>Seu perfil de acesso:</strong> ${roleLabel}
              </div>
              
              <p>Com este sistema, você poderá:</p>
              <ul>
                <li>📊 Acompanhar o progresso das ações do Plano</li>
                <li>📎 Gerenciar evidências e documentos comprobatórios</li>
                <li>📈 Visualizar indicadores de desempenho</li>
                <li>🔔 Receber alertas de prazos importantes</li>
              </ul>
              
              <p style="text-align: center;">
                <a href="${appUrl}" class="button" style="color: white;">Acessar o Sistema</a>
              </p>
              
              <p><em>Você receberá um email separado com as instruções para definir sua senha de acesso.</em></p>
            </div>
            <div class="footer">
              <p>Tribunal de Justiça do Estado do Acre - TJAC</p>
              <p>Este é um email automático, não responda.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log('Welcome email sent successfully:', emailResponse);

    return new Response(
      JSON.stringify({ success: true, message: 'Email enviado com sucesso' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error sending welcome email:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

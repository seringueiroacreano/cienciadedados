import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // --- Authorization: allow scheduled cron / internal callers using the
    // service-role key, or an authenticated administrator. ---
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "").trim();
    let authorized = false;
    if (token && token === serviceRoleKey) {
      authorized = true;
    } else if (token) {
      const authClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: userData } = await authClient.auth.getUser();
      if (userData?.user) {
        const { data: adminRole } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userData.user.id)
          .eq("role", "administrador")
          .maybeSingle();
        if (adminRole) authorized = true;
      }
    }
    if (!authorized) {
      return new Response(
        JSON.stringify({ error: "Não autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all admin users
    const { data: adminRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "administrador");

    if (!adminRoles || adminRoles.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No admins found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get admin profiles
    const adminIds = adminRoles.map((r: any) => r.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, nome, email")
      .in("user_id", adminIds);

    if (!profiles || profiles.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No profiles found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Count indicators with panel links
    const { count } = await supabase
      .from("indicadores")
      .select("id", { count: "exact", head: true })
      .not("painel_url", "is", null);

    // Create notifications for each admin
    const notifications = profiles.map((p: any) => ({
      user_id: p.user_id,
      title: "⏰ Atualização diária de indicadores",
      message: `Bom dia! É hora de atualizar os ${count || 0} indicadores do sistema. Acesse a aba Indicadores > Atualização Rápida para consultar os painéis Power BI e registrar os valores atualizados.`,
      type: "reminder",
      action_url: "/indicadores",
    }));

    const { error } = await supabase.from("notifications").insert(notifications);
    if (error) throw error;

    // Try to send emails via Resend
    const resendKey = Deno.env.get("RESEND_API_KEY");
    let emailsSent = 0;

    if (resendKey) {
      for (const profile of profiles) {
        try {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "PrêmioCNJ <noreply@resend.dev>",
              to: [profile.email],
              subject: "⏰ Lembrete: Atualização Diária de Indicadores",
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #1B3A6B;">Bom dia, ${profile.nome}!</h2>
                  <p>Este é um lembrete para atualização dos indicadores do <strong>Prêmio CNJ de Qualidade 2026</strong>.</p>
                  <p>Há <strong>${count || 0} indicadores</strong> com painéis Power BI vinculados aguardando verificação.</p>
                  <p>Acesse o sistema e utilize a aba <strong>Atualização Rápida</strong> para consultar os painéis e registrar os valores atualizados.</p>
                  <hr style="border: 1px solid #eee; margin: 20px 0;" />
                  <p style="color: #888; font-size: 12px;">Sistema PrêmioCNJ — TJAC</p>
                </div>
              `,
            }),
          });
          emailsSent++;
        } catch (e) {
          console.error("Email error for", profile.email, e);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        notifications_created: notifications.length,
        emails_sent: emailsSent,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

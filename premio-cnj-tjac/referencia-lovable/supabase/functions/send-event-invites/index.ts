import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Escape database-sourced values before inserting them into HTML email bodies.
const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Only allow http(s) links; reject javascript: and other unsafe protocols.
const safeUrl = (u: unknown): string | null => {
  const s = String(u ?? "").trim();
  if (/^https?:\/\//i.test(s)) return s;
  return null;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // --- Authorization: require an authenticated admin caller ---
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await authClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: adminRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .eq("role", "administrador")
      .maybeSingle();
    if (!adminRole) {
      return new Response(JSON.stringify({ error: "Apenas administradores podem enviar convites" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }


    const { event_id } = await req.json();

    if (!event_id) {
      return new Response(JSON.stringify({ error: "event_id é obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch event
    const { data: event, error: eventError } = await supabase
      .from("agenda_events")
      .select("*")
      .eq("id", event_id)
      .single();

    if (eventError || !event) {
      console.error("Evento não encontrado:", eventError);
      return new Response(JSON.stringify({ error: "Evento não encontrado" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch pending invites
    const { data: invites, error: invitesError } = await supabase
      .from("agenda_invites")
      .select("*")
      .eq("event_id", event_id)
      .eq("status", "pendente");

    if (invitesError) {
      console.error("Erro ao buscar convites:", invitesError);
      return new Response(
        JSON.stringify({ error: "Erro ao buscar convites" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!invites || invites.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "Sem convites pendentes" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!resendApiKey) {
      console.error("RESEND_API_KEY não configurada");
      return new Response(
        JSON.stringify({ error: "Serviço de e-mail não configurado. Configure a RESEND_API_KEY." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const startDate = new Date(event.start_time);
    const endDate = new Date(event.end_time);
    const dateStr = startDate.toLocaleDateString("pt-BR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const timeStr = event.all_day
      ? "Dia inteiro"
      : `${startDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} – ${endDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;

    // Pre-escape all database-sourced fields used in the email HTML.
    const safeTitle = esc(event.title);
    const safeLocation = event.location ? esc(event.location) : "";
    const safeDescription = event.description ? esc(event.description) : "";
    const safeMeetingLink = safeUrl(event.meeting_link);
    const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(String(event.color ?? "")) ? event.color : "#3b82f6";

    let emailsSent = 0;
    const errors: string[] = [];

    for (const invite of invites) {
      const acceptUrl = `${supabaseUrl}/functions/v1/rsvp-event?token=${invite.token}&response=aceito`;
      const declineUrl = `${supabaseUrl}/functions/v1/rsvp-event?token=${invite.token}&response=recusado`;

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
          <div style="background: ${safeColor}; padding: 24px 32px;">
            <h1 style="color: #ffffff; margin: 0; font-size: 22px;">📅 Convite para Evento</h1>
          </div>
          <div style="padding: 32px;">
            <h2 style="margin: 0 0 16px; color: #1f2937; font-size: 20px;">${safeTitle}</h2>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr>
                <td style="padding: 8px 0; color: #6b7280; width: 100px;">📆 Data:</td>
                <td style="padding: 8px 0; color: #1f2937; font-weight: 500;">${dateStr}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280;">🕐 Horário:</td>
                <td style="padding: 8px 0; color: #1f2937; font-weight: 500;">${timeStr}</td>
              </tr>
              ${safeLocation ? `<tr><td style="padding: 8px 0; color: #6b7280;">📍 Local:</td><td style="padding: 8px 0; color: #1f2937;">${safeLocation}</td></tr>` : ""}
              ${safeMeetingLink ? `<tr><td style="padding: 8px 0; color: #6b7280;">🔗 Link:</td><td style="padding: 8px 0;"><a href="${esc(safeMeetingLink)}" style="color: #3b82f6;">${esc(safeMeetingLink)}</a></td></tr>` : ""}
            </table>

            ${safeDescription ? `<div style="background: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 24px;"><p style="margin: 0; color: #4b5563; line-height: 1.6;">${safeDescription}</p></div>` : ""}

            <div style="text-align: center; margin-top: 24px;">
              <a href="${acceptUrl}" style="display: inline-block; background: #22c55e; color: #fff; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-right: 12px;">✅ Aceitar</a>
              <a href="${declineUrl}" style="display: inline-block; background: #ef4444; color: #fff; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600;">❌ Recusar</a>
            </div>
          </div>
          <div style="background: #f3f4f6; padding: 16px 32px; text-align: center;">
            <p style="margin: 0; color: #9ca3af; font-size: 12px;">Sistema de Gestão – TJAC | Prêmio CNJ Qualidade 2026</p>
          </div>
        </div>
      `;

      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resendApiKey}`,
          },
          body: JSON.stringify({
            from: "Agenda TJAC <onboarding@resend.dev>",
            to: [invite.email],
            subject: `📅 Convite: ${event.title} – ${dateStr}`,
            html,
          }),
        });

        const result = await res.json();
        
        if (!res.ok) {
          console.error(`Erro Resend para ${invite.email}:`, JSON.stringify(result));
          errors.push(`${invite.email}: ${result.message || result.error || 'Erro desconhecido'}`);
        } else {
          console.log(`E-mail enviado para ${invite.email}:`, result.id);
          emailsSent++;
        }
      } catch (e) {
        console.error(`Erro ao enviar para ${invite.email}:`, e);
        errors.push(`${invite.email}: ${e.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: emailsSent > 0,
        emails_sent: emailsSent,
        total_invites: invites.length,
        errors: errors.length > 0 ? errors : undefined,
        note: "Usando sandbox Resend (onboarding@resend.dev). E-mails só são entregues ao e-mail cadastrado na conta Resend. Para envio em produção, configure um domínio verificado.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Erro:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

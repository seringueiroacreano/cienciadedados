import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Escape values that come from the database before inserting them into HTML.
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
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    const response = url.searchParams.get("response");

    if (!token || !response || !["aceito", "recusado"].includes(response)) {
      return new Response(
        "<html><body><h1>Link inválido</h1></body></html>",
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: invite, error } = await supabase
      .from("agenda_invites")
      .update({ status: response, responded_at: new Date().toISOString() })
      .eq("token", token)
      .select("*, agenda_events(*)")
      .single();

    if (error || !invite) {
      return new Response(
        "<html><body style='font-family:Arial;text-align:center;padding:60px;'><h1>❌ Convite não encontrado</h1><p>Este link pode ter expirado ou já foi utilizado.</p></body></html>",
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const event = (invite as any).agenda_events;
    const emoji = response === "aceito" ? "✅" : "❌";
    const statusText = response === "aceito" ? "Aceito" : "Recusado";
    const color = response === "aceito" ? "#22c55e" : "#ef4444";

    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"><title>Resposta ao Convite</title></head>
      <body style="font-family: Arial, sans-serif; background: #f3f4f6; margin: 0; padding: 40px;">
        <div style="max-width: 500px; margin: 0 auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
          <div style="background: ${color}; padding: 24px; text-align: center;">
            <h1 style="color: #fff; margin: 0; font-size: 24px;">${emoji} Convite ${statusText}</h1>
          </div>
          <div style="padding: 32px; text-align: center;">
            <h2 style="margin: 0 0 12px;">${esc(event?.title || 'Evento')}</h2>
            <p style="color: #6b7280;">Sua resposta foi registrada com sucesso.</p>
            ${(() => { const link = safeUrl(event?.meeting_link); return link && response === 'aceito' ? `<a href="${esc(link)}" style="display: inline-block; margin-top: 16px; background: #3b82f6; color: #fff; padding: 10px 24px; border-radius: 8px; text-decoration: none;">🔗 Acessar Reunião</a>` : ''; })()}
          </div>
        </div>
      </body>
      </html>
    `;

    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (error) {
    return new Response(
      `<html><body><h1>Erro</h1><p>Não foi possível processar sua resposta.</p></body></html>`,
      { status: 500, headers: { "Content-Type": "text/html" } }
    );
  }
});

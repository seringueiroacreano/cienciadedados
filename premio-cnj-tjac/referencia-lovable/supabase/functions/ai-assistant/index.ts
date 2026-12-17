import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Auth check: require valid JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Fetch current prize items summary for context
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: itens } = await supabase
      .from("itens_premio")
      .select("eixo, status, valor_premio, requisito, artigo_inciso, setor_responsavel")
      .order("numero");

    // Build a summary of current status
    const statusCounts: Record<string, Record<string, number>> = {};
    const totalByEixo: Record<string, number> = {};
    let totalPontos = 0;
    let pontosConcluidos = 0;

    (itens || []).forEach((item: any) => {
      if (!statusCounts[item.eixo]) statusCounts[item.eixo] = {};
      statusCounts[item.eixo][item.status] = (statusCounts[item.eixo][item.status] || 0) + 1;
      totalByEixo[item.eixo] = (totalByEixo[item.eixo] || 0) + (item.valor_premio || 0);
      totalPontos += item.valor_premio || 0;
      if (item.status === "concluído" || item.status === "atendido") {
        pontosConcluidos += item.valor_premio || 0;
      }
    });

    const resumoStatus = Object.entries(statusCounts)
      .map(([eixo, counts]) => `${eixo}: ${JSON.stringify(counts)}`)
      .join("\n");

    const resumoPontos = Object.entries(totalByEixo)
      .map(([eixo, pts]) => `${eixo}: ${pts} pontos`)
      .join(", ");

    const systemPrompt = `Você é o Assistente do Prêmio CNJ de Qualidade 2026, integrado ao sistema de acompanhamento do Tribunal de Justiça do Acre (TJAC).

## Seu papel:
- Ajudar os usuários a entender os requisitos do Prêmio CNJ de Qualidade
- Explicar o que cada eixo, artigo e requisito significa
- Sugerir ações concretas para melhorar a pontuação
- Analisar o status atual e identificar prioridades
- Responder perguntas sobre prazos, responsáveis e procedimentos

## Estrutura do Prêmio CNJ 2026:
O prêmio é dividido em 4 eixos temáticos:
1. **Governança** (Art. 9º) - Gestão institucional, políticas internas, inclusão, acessibilidade
2. **Produtividade** (Art. 10) - Índices de desempenho, metas nacionais, tempo de tramitação
3. **Transparência** (Art. 11) - Ranking de transparência, ouvidoria, atendimento ao cidadão
4. **Dados e Tecnologia** (Art. 12) - DataJud, sistemas digitais, inclusão digital, PDPJ

## Status Atual dos Itens (dados em tempo real do sistema):
Total de itens: ${(itens || []).length}
Total de pontos possíveis: ${totalPontos}
Pontos concluídos: ${pontosConcluidos}

Distribuição por eixo: ${resumoPontos}

Status por eixo:
${resumoStatus}

## Diretrizes:
- Responda sempre em português brasileiro
- Seja objetivo e prático nas sugestões
- Quando sugerir ações, indique o artigo/inciso correspondente
- Priorize itens com maior pontuação que ainda não foram concluídos
- Considere os setores responsáveis ao fazer recomendações
- Use formatação markdown para melhor legibilidade`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos de IA esgotados. Entre em contato com o administrador." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "Erro no serviço de IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("ai-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const UNIT_ACCOUNTS = [
  {
    login: 'SETIC',
    email: 'setic@externo.tjac.jus.br',
    password: Deno.env.get('SETIC_PASSWORD') ?? '',
    nome: 'SETIC - Secretaria de Tecnologia da Informação e Comunicação',
    unidade: 'SETIC',
  },
  {
    login: 'COGER',
    email: 'coger@externo.tjac.jus.br',
    password: Deno.env.get('COGER_PASSWORD') ?? '',
    nome: 'COGER - Corregedoria Geral da Justiça',
    unidade: 'COGER',
  },
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // --- Authorization: only the super admin may run this provisioning script. ---
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace('Bearer ', '').trim();
    if (!token) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await authClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { data: isSuperAdmin } = await authClient.rpc('check_is_super_admin');
    if (isSuperAdmin !== true) {
      return new Response(JSON.stringify({ error: 'Apenas o super administrador pode executar esta ação' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Ensure required credentials are configured as secrets (never hardcoded).
    if (UNIT_ACCOUNTS.some((a) => !a.password)) {
      return new Response(JSON.stringify({ error: 'Senhas das unidades não configuradas (SETIC_PASSWORD / COGER_PASSWORD)' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const results = [];

    for (const account of UNIT_ACCOUNTS) {
      try {
        // Create auth user with password
        const { data: userData, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: account.email,
          password: account.password,
          email_confirm: true,
          user_metadata: { full_name: account.nome },
        });

        if (createError) {
          if (createError.message.includes('already been registered')) {
            results.push({ login: account.login, status: 'already_exists' });
            continue;
          }
          results.push({ login: account.login, status: 'error', error: createError.message });
          continue;
        }

        const userId = userData.user.id;

        // Add to allowed_emails
        await supabaseAdmin.from('allowed_emails').upsert(
          { email: account.email },
          { onConflict: 'email' }
        );

        // Create profile
        await supabaseAdmin.from('profiles').upsert(
          { user_id: userId, nome: account.nome, email: account.email, unidade: account.unidade },
          { onConflict: 'user_id' }
        );

        // Assign gestor_unidade role
        await supabaseAdmin.from('user_roles').upsert(
          { user_id: userId, role: 'gestor_unidade' },
          { onConflict: 'user_id' }
        );

        results.push({ login: account.login, status: 'created', userId });
      } catch (err) {
        results.push({ login: account.login, status: 'error', error: String(err) });
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

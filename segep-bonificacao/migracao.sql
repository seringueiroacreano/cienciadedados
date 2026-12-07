begin;
create schema if not exists segep_bonificacao;
revoke all on schema segep_bonificacao from public, anon, authenticated;
grant usage on schema segep_bonificacao to authenticated;

create table if not exists segep_bonificacao.membros (
    usuario uuid primary key references auth.users(id),
    ativo boolean not null default true
);
create table if not exists segep_bonificacao.regras (
    edicao int not null,
    categoria text not null,
    centavos bigint not null check (centavos > 0),
    referencia text not null,
    primary key (edicao, categoria)
);
insert into segep_bonificacao.regras values
    (2026, 'Excelência', 10000000, 'Portaria 5030/2026, art. 3º, I'),
    (2026, 'Diamante', 7000000, 'Portaria 5030/2026, art. 3º, II'),
    (2026, 'Ouro', 5000000, 'Portaria 5030/2026, art. 3º, III'),
    (2026, 'Oficial de Justiça Mais Eficiente', 1000000, 'Portaria 5030/2026, art. 4º')
on conflict do nothing;

create table if not exists segep_bonificacao.coletas (
    id text primary key check (id ~ '^[0-9a-f]{64}$'),
    edicao int not null,
    fonte text not null,
    coletado timestamptz not null,
    atualizacao_painel text,
    resumo jsonb not null,
    registrado_em timestamptz not null default now()
);
create table if not exists segep_bonificacao.resultados (
    coleta text references segep_bonificacao.coletas,
    unidade text,
    grau text not null check (grau in ('G1','G2','JE','TR')),
    classe text not null,
    pontos numeric not null,
    primary key (coleta, unidade)
);
create table if not exists segep_bonificacao.vinculos (
    coleta text references segep_bonificacao.coletas,
    matricula text,
    unidade_origem text,
    servidor text not null,
    unidade text,
    meses text,
    primary key (coleta, matricula, unidade_origem),
    foreign key (coleta, unidade) references segep_bonificacao.resultados
);
create table if not exists segep_bonificacao.oficiais (
    coleta text references segep_bonificacao.coletas,
    nome text,
    lotacao text,
    linha jsonb not null,
    primary key (coleta, nome, lotacao)
);
create table if not exists segep_bonificacao.simulacoes (
    coleta text,
    unidade text,
    centavos bigint not null check (centavos >= 0),
    beneficiarios int not null check (beneficiarios >= 0),
    status text not null check (status in ('provisoria','sem_vinculo')),
    primary key (coleta, unidade),
    foreign key (coleta, unidade) references segep_bonificacao.resultados
);
create table if not exists segep_bonificacao.parcelas (
    coleta text,
    unidade text,
    matricula text,
    centavos bigint not null check (centavos >= 0),
    primary key (coleta, unidade, matricula),
    foreign key (coleta, unidade) references segep_bonificacao.simulacoes
);
create table if not exists segep_bonificacao.pendencias (
    coleta text references segep_bonificacao.coletas,
    tipo text,
    referencia text,
    unidades jsonb,
    primary key (coleta, tipo, referencia)
);
create table if not exists segep_bonificacao.premiacao_individual (
    coleta text primary key references segep_bonificacao.coletas,
    centavos bigint not null check (centavos > 0),
    vencedor text,
    lotacao text,
    confirmado_em timestamptz,
    check ((vencedor is null and lotacao is null and confirmado_em is null)
        or (vencedor is not null and lotacao is not null and confirmado_em is not null)),
    foreign key (coleta, vencedor, lotacao) references segep_bonificacao.oficiais
);

alter table segep_bonificacao.membros enable row level security;
create or replace function segep_bonificacao.autorizado()
returns boolean language sql stable security definer set search_path = '' as $$
    select exists (select 1 from segep_bonificacao.membros where usuario = auth.uid() and ativo)
$$;
revoke all on function segep_bonificacao.autorizado() from public;
grant execute on function segep_bonificacao.autorizado() to authenticated;
do $$
declare nome text;
begin
    foreach nome in array array['regras','coletas','resultados','vinculos','oficiais','simulacoes','parcelas','pendencias','premiacao_individual']
    loop
        execute format('alter table segep_bonificacao.%I enable row level security', nome);
        execute format('revoke all on segep_bonificacao.%I from public, anon, authenticated', nome);
        execute format('grant select on segep_bonificacao.%I to authenticated', nome);
        execute format('drop policy if exists leitura_segep on segep_bonificacao.%I', nome);
        execute format('create policy leitura_segep on segep_bonificacao.%I for select to authenticated using ((select segep_bonificacao.autorizado()))', nome);
    end loop;
end $$;

create or replace function public.segep_importar_bonificacao(lote jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
    id_lote text := lote->>'id';
    ano int := (lote->>'edicao')::int;
begin
    insert into segep_bonificacao.coletas(id, edicao, fonte, coletado, atualizacao_painel, resumo)
    values (id_lote, ano, lote->>'fonte', (lote->>'coletado')::timestamptz, lote->>'atualizacao_painel', lote->'resumo')
    on conflict do nothing;
    if not found then return id_lote; end if;

    insert into segep_bonificacao.resultados
    select id_lote, x.unidade, x.grau, x.classe, x.pontos
    from jsonb_to_recordset(lote->'resultados') x(unidade text, grau text, classe text, pontos numeric);
    insert into segep_bonificacao.vinculos
    select id_lote, x.matricula, x.unidade_origem, x.servidor, x.unidade, x.meses
    from jsonb_to_recordset(lote->'vinculos') x(matricula text, unidade_origem text, servidor text, unidade text, meses text);
    insert into segep_bonificacao.oficiais
    select id_lote, trim(x->>'Oficial'), trim(x->>'Lotação'), x
    from jsonb_array_elements(lote->'oficiais') x;
    insert into segep_bonificacao.simulacoes
    select id_lote, x.unidade, x.centavos, x.beneficiarios, x.status
    from jsonb_to_recordset(lote->'simulacoes') x(unidade text, centavos bigint, beneficiarios int, status text);
    insert into segep_bonificacao.parcelas
    select id_lote, x.unidade, x.matricula, x.centavos
    from jsonb_to_recordset(lote->'parcelas') x(unidade text, matricula text, centavos bigint);
    insert into segep_bonificacao.pendencias
    select id_lote, x.tipo, x.referencia, x.unidades
    from jsonb_to_recordset(lote->'pendencias') x(tipo text, referencia text, unidades jsonb);
    insert into segep_bonificacao.premiacao_individual(coleta, centavos)
    select id_lote, centavos from segep_bonificacao.regras
    where edicao = ano and categoria = 'Oficial de Justiça Mais Eficiente';
    if not found then raise exception 'Edição sem regra de premiação individual'; end if;

    if exists (
        select 1 from segep_bonificacao.simulacoes s
        join segep_bonificacao.resultados u using (coleta, unidade)
        left join segep_bonificacao.regras r on r.edicao = ano and r.categoria = u.classe
        left join lateral (
            select count(*) as qtd, coalesce(sum(p.centavos), 0) as total
            from segep_bonificacao.parcelas p where p.coleta = s.coleta and p.unidade = s.unidade
        ) p on true
        left join lateral (
            select count(distinct v.matricula) as qtd from segep_bonificacao.vinculos v
            where v.coleta = s.coleta and v.unidade = s.unidade
        ) v on true
        where s.coleta = id_lote and
              (s.centavos <> coalesce(r.centavos, 0) or s.beneficiarios <> v.qtd
               or (s.status = 'sem_vinculo') <> (v.qtd = 0)
               or p.qtd <> case when s.centavos > 0 then v.qtd else 0 end
               or p.total <> case when v.qtd > 0 then s.centavos else 0 end)
    ) or exists (
        select 1 from segep_bonificacao.parcelas p where p.coleta = id_lote
        and not exists (select 1 from segep_bonificacao.vinculos v
                        where v.coleta = p.coleta and v.unidade = p.unidade and v.matricula = p.matricula)
    ) or (select count(*) from segep_bonificacao.resultados where coleta = id_lote)
         <> (select count(*) from segep_bonificacao.simulacoes where coleta = id_lote) then
        raise exception 'Rateio não reconciliado';
    end if;
    return id_lote;
end $$;
revoke all on function public.segep_importar_bonificacao(jsonb) from public, anon, authenticated;
grant execute on function public.segep_importar_bonificacao(jsonb) to service_role;
commit;

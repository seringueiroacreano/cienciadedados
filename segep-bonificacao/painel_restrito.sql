begin;
create or replace function public.segep_painel_restrito()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
    coleta_id text;
begin
    if not segep_bonificacao.autorizado() then
        raise exception 'Acesso não autorizado pela SEGEP' using errcode = '42501';
    end if;

    select id into coleta_id from segep_bonificacao.coletas
    order by coletado desc, registrado_em desc, id desc limit 1;

    return jsonb_build_object(
        'atualizacao', (select atualizacao_painel from segep_bonificacao.coletas where id = coleta_id),
        'unidades', coalesce((
            select jsonb_agg(jsonb_build_object(
                'unidade', r.unidade, 'grau', r.grau, 'classe', r.classe,
                'pontos', r.pontos, 'centavos', s.centavos, 'status', s.status,
                'servidores', coalesce((
                    select jsonb_agg(jsonb_build_object(
                        'nome', v.servidor, 'matricula', v.matricula, 'centavos', p.centavos
                    ) order by v.servidor, v.matricula)
                    from (
                        select distinct on (matricula) matricula, servidor
                        from segep_bonificacao.vinculos
                        where coleta = coleta_id and unidade = r.unidade
                        order by matricula, unidade_origem
                    ) v
                    left join segep_bonificacao.parcelas p
                        on p.coleta = coleta_id and p.unidade = r.unidade and p.matricula = v.matricula
                ), '[]'::jsonb)
            ) order by r.unidade)
            from segep_bonificacao.resultados r
            left join segep_bonificacao.simulacoes s using (coleta, unidade)
            where r.coleta = coleta_id
        ), '[]'::jsonb),
        'oficiais', (select count(*) from segep_bonificacao.oficiais where coleta = coleta_id),
        'pendencias', coalesce((
            select jsonb_object_agg(tipo, quantidade) from (
                select tipo, count(*) as quantidade from segep_bonificacao.pendencias
                where coleta = coleta_id group by tipo
            ) p
        ), '{}'::jsonb)
    );
end;
$$;
revoke all on function public.segep_painel_restrito() from public, anon;
grant execute on function public.segep_painel_restrito() to authenticated;
notify pgrst, 'reload schema';
commit;

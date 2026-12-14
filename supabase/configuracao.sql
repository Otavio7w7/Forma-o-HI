-- =========================================================
-- FORMAÇÃO HI — LOGIN E PROGRESSO DOS COLABORADORES
-- Rodar uma vez no Supabase: SQL Editor → New query → colar → Run.
-- Usado por Assets/conta.js (alunos) e Assets/admin.html (painel ADM).
-- =========================================================

-- Progresso de cada colaborador (uma linha por conta)
create table if not exists public.progresso (
    user_id       uuid primary key references auth.users (id) on delete cascade,
    nome          text not null,
    email         text,
    etapas        integer[] not null default '{}',
    ultima_etapa  integer check (ultima_etapa between 1 and 15),
    ultimo_acesso timestamptz not null default now(),
    criado_em     timestamptz not null default now()
);

-- Quem pode ver o painel ADM
create table if not exists public.admins (
    user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.progresso enable row level security;
alter table public.admins    enable row level security;

-- true se quem está logado é ADM
create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Regras de acesso (RLS)
drop policy if exists "progresso: ler o proprio ou admin" on public.progresso;
create policy "progresso: ler o proprio ou admin"
    on public.progresso for select to authenticated
    using (user_id = auth.uid() or public.eh_admin());

drop policy if exists "progresso: criar o proprio" on public.progresso;
create policy "progresso: criar o proprio"
    on public.progresso for insert to authenticated
    with check (user_id = auth.uid());

drop policy if exists "progresso: alterar o proprio" on public.progresso;
create policy "progresso: alterar o proprio"
    on public.progresso for update to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "admins: ver a propria linha" on public.admins;
create policy "admins: ver a propria linha"
    on public.admins for select to authenticated
    using (user_id = auth.uid());

-- Permissões da API (usuário logado; visitante sem login não acessa nada)
revoke all on public.progresso from anon;
revoke all on public.admins    from anon;
grant select, insert, update on public.progresso to authenticated;
grant select                 on public.admins    to authenticated;
grant execute on function public.eh_admin() to authenticated;


-- =========================================================
-- DEPOIS de criar a SUA conta pelo site, rode só a linha abaixo
-- (trocando o e-mail) para virar ADM:
--
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'seu.email@exemplo.com';
-- =========================================================


-- =========================================================
-- MEUS ARQUIVOS — REGISTRO DA PASTA LOCAL (Assets/meus-arquivos.js)
-- Guarda SÓ a lista (nome, tipo, tamanho, data) do que está em
-- Documentos\Formação HI de cada colaborador. O conteúdo dos
-- arquivos nunca sai do PC. Pode rodar este bloco sozinho.
--
-- etapa = 0  → registro da própria pasta (criado_em = quando foi
--              registrada pela primeira vez)
-- etapa 1-15 → arquivos da subpasta daquela etapa
-- arquivos   → [{ "n": nome, "t": "f"|"d", "s": bytes, "m": data, "q": itens da pasta }]
-- =========================================================
create table if not exists public.arquivos_formacao (
    user_id       uuid not null references auth.users (id) on delete cascade,
    etapa         integer not null check (etapa between 0 and 15),
    arquivos      jsonb not null default '[]'::jsonb,
    criado_em     timestamptz not null default now(),
    atualizado_em timestamptz not null default now(),
    primary key (user_id, etapa)
);

alter table public.arquivos_formacao enable row level security;

drop policy if exists "arquivos: ler o proprio ou admin" on public.arquivos_formacao;
create policy "arquivos: ler o proprio ou admin"
    on public.arquivos_formacao for select to authenticated
    using (user_id = auth.uid() or public.eh_admin());

drop policy if exists "arquivos: criar o proprio" on public.arquivos_formacao;
create policy "arquivos: criar o proprio"
    on public.arquivos_formacao for insert to authenticated
    with check (user_id = auth.uid());

drop policy if exists "arquivos: alterar o proprio" on public.arquivos_formacao;
create policy "arquivos: alterar o proprio"
    on public.arquivos_formacao for update to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

revoke all on public.arquivos_formacao from anon;
grant select, insert, update on public.arquivos_formacao to authenticated;


-- =========================================================
-- LOGIN POR USUÁRIO (Assets/conta.js)
-- Cadastro: nome, usuário, e-mail e senha. Login: usuário OU e-mail
-- + senha. "Esqueci minha senha" continua pelo e-mail.
-- O usuário vai no cadastro (user_metadata.usuario) e o gatilho abaixo
-- grava na tabela usuarios (único, minúsculo). Pode rodar este bloco
-- sozinho.
--
-- Contas criadas ANTES deste bloco não têm usuário: continuam entrando
-- com o e-mail. Para dar um usuário a uma delas:
--   insert into public.usuarios (user_id, usuario)
--   select id, 'nome.usuario' from auth.users where email = 'email@exemplo.com';
-- =========================================================
create table if not exists public.usuarios (
    user_id uuid primary key references auth.users (id) on delete cascade,
    usuario text not null unique check (usuario ~ '^[a-z0-9._-]{3,30}$')
);

alter table public.usuarios enable row level security;

drop policy if exists "usuarios: ler o proprio ou admin" on public.usuarios;
create policy "usuarios: ler o proprio ou admin"
    on public.usuarios for select to authenticated
    using (user_id = auth.uid() or public.eh_admin());

revoke all on public.usuarios from anon;
grant select on public.usuarios to authenticated;

-- grava o usuário escolhido no cadastro (falha o cadastro se já existir)
create or replace function public.registrar_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    u text := lower(trim(coalesce(new.raw_user_meta_data ->> 'usuario', '')));
begin
    if u <> '' then
        if u !~ '^[a-z0-9._-]{3,30}$' then
            raise exception 'usuario_invalido';
        end if;
        if exists (select 1 from public.usuarios where usuario = u) then
            raise exception 'usuario_em_uso';
        end if;
        insert into public.usuarios (user_id, usuario) values (new.id, u);
    end if;
    return new;
end;
$$;

drop trigger if exists ao_criar_conta_registrar_usuario on auth.users;
create trigger ao_criar_conta_registrar_usuario
    after insert on auth.users
    for each row execute function public.registrar_usuario();

-- login por usuário: devolve o e-mail da conta (ou null)
create or replace function public.email_do_usuario(p_usuario text)
returns text
language sql
stable
security definer
set search_path = public
as $$
    select a.email
    from public.usuarios x
    join auth.users a on a.id = x.user_id
    where x.usuario = lower(trim(p_usuario))
    limit 1;
$$;

-- cadastro: true se o usuário ainda está livre
create or replace function public.usuario_disponivel(p_usuario text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select not exists (select 1 from public.usuarios where usuario = lower(trim(p_usuario)));
$$;

-- contas criadas com usuário antes deste bloco existir
insert into public.usuarios (user_id, usuario)
select distinct on (lower(trim(raw_user_meta_data ->> 'usuario')))
       id, lower(trim(raw_user_meta_data ->> 'usuario'))
from auth.users
where lower(trim(coalesce(raw_user_meta_data ->> 'usuario', ''))) ~ '^[a-z0-9._-]{3,30}$'
order by lower(trim(raw_user_meta_data ->> 'usuario')), created_at
on conflict do nothing;

revoke all on function public.email_do_usuario(text)   from public;
revoke all on function public.usuario_disponivel(text) from public;
grant execute on function public.email_do_usuario(text)   to anon, authenticated;
grant execute on function public.usuario_disponivel(text) to anon, authenticated;

-- Execute no SQL Editor do Supabase.
create table if not exists public.evolucao_dados (
 user_id uuid primary key references auth.users(id) on delete cascade,
 dados jsonb not null,
 versao bigint not null default 1,
 atualizado_em timestamptz not null default now()
);
alter table public.evolucao_dados enable row level security;
revoke all on public.evolucao_dados from anon;
grant select, insert, update on public.evolucao_dados to authenticated;
drop policy if exists "ler proprio" on public.evolucao_dados;
create policy "ler proprio" on public.evolucao_dados for select to authenticated using (auth.uid() = user_id);
drop policy if exists "inserir proprio" on public.evolucao_dados;
create policy "inserir proprio" on public.evolucao_dados for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "atualizar proprio" on public.evolucao_dados;
create policy "atualizar proprio" on public.evolucao_dados for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

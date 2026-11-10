-- Asphalte v52 : sauvegarde en ligne par e-mail
-- À coller dans Supabase → SQL Editor → New query → Run (une seule fois)

create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.saves enable row level security;

-- chacun ne voit et ne modifie QUE sa propre sauvegarde
drop policy if exists "lire sa sauvegarde" on public.saves;
drop policy if exists "créer sa sauvegarde" on public.saves;
drop policy if exists "modifier sa sauvegarde" on public.saves;
drop policy if exists "supprimer sa sauvegarde" on public.saves;
create policy "lire sa sauvegarde" on public.saves for select to authenticated using (auth.uid() = user_id);
create policy "créer sa sauvegarde" on public.saves for insert to authenticated with check (auth.uid() = user_id);
create policy "modifier sa sauvegarde" on public.saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supprimer sa sauvegarde" on public.saves for delete to authenticated using (auth.uid() = user_id);

-- taille maximale d'une sauvegarde : 1 Mo
alter table public.saves drop constraint if exists saves_taille;
alter table public.saves add constraint saves_taille check (pg_column_size(data) < 1000000);

-- « Supprimer mon compte » : efface l'adresse e-mail et la sauvegarde (RGPD)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

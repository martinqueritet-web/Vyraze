-- Vyraze : comptes et sauvegarde en ligne (v52 sauvegarde, v63 comptes, pseudo, amis)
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

-- =====================================================================
-- Vyraze v63 : comptes (e-mail + mot de passe), pseudo unique, amis
-- (à coller aussi, une seule fois ; peut être relancé sans risque)
-- =====================================================================

-- profil public minimal : pseudo unique (sans tenir compte des majuscules) et partie en ligne en cours
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null check (pseudo ~ '^[A-Za-z0-9_-]{3,16}$'),
  online_code text check (online_code is null or online_code ~ '^[A-Z0-9]{6}$'),
  online_at timestamptz,
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_pseudo_unique on public.profiles (lower(pseudo));
alter table public.profiles enable row level security;
drop policy if exists "lire son profil" on public.profiles;
drop policy if exists "créer son profil" on public.profiles;
drop policy if exists "modifier son profil" on public.profiles;
create policy "lire son profil" on public.profiles for select to authenticated using (auth.uid() = user_id);
create policy "créer son profil" on public.profiles for insert to authenticated with check (auth.uid() = user_id);
create policy "modifier son profil" on public.profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- amitiés : une ligne par demande (de user_id vers friend_id) ; lues et modifiées seulement par les fonctions ci-dessous
create table if not exists public.friends (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
alter table public.friends enable row level security;   -- aucune règle : accès direct interdit, tout passe par les fonctions

-- pseudo déjà pris ? (utilisable avant de créer son compte ; ne renvoie que vrai / faux)
create or replace function public.pseudo_taken(p text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where lower(pseudo) = lower(p));
$$;
grant execute on function public.pseudo_taken(text) to anon, authenticated;

-- demande d'ami par pseudo : 'sent', 'accepted' (s'il m'avait déjà demandé) ou 'notfound'
create or replace function public.friend_request(p text) returns text
language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  select user_id into other from public.profiles where lower(pseudo) = lower(p);
  if other is null or other = auth.uid() then return 'notfound'; end if;
  if exists (select 1 from public.friends where user_id = other and friend_id = auth.uid()) then
    update public.friends set status = 'accepted' where user_id = other and friend_id = auth.uid();
    return 'accepted';
  end if;
  insert into public.friends (user_id, friend_id) values (auth.uid(), other) on conflict do nothing;
  return 'sent';
end; $$;

-- accepter (true) ou refuser / retirer (false)
create or replace function public.friend_answer(other uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if accept then
    update public.friends set status = 'accepted' where user_id = other and friend_id = auth.uid();
  else
    delete from public.friends where (user_id = other and friend_id = auth.uid()) or (user_id = auth.uid() and friend_id = other);
  end if;
end; $$;

-- ma liste : pseudo, état, et code de la partie en ligne seulement pour les amis acceptés actifs depuis moins de 3 min
create or replace function public.my_friends() returns table (friend_id uuid, pseudo text, status text, incoming boolean, online_code text)
language sql security definer set search_path = public stable as $$
  select o.id, pr.pseudo, f.status, (f.friend_id = auth.uid()),
         case when f.status = 'accepted' and pr.online_at > now() - interval '3 minutes' then pr.online_code else null end
  from public.friends f
  cross join lateral (select case when f.user_id = auth.uid() then f.friend_id else f.user_id end as id) o
  join public.profiles pr on pr.user_id = o.id
  where f.user_id = auth.uid() or f.friend_id = auth.uid()
  order by f.status, pr.pseudo;
$$;
revoke all on function public.friend_request(text), public.friend_answer(uuid, boolean), public.my_friends() from public, anon;
grant execute on function public.friend_request(text), public.friend_answer(uuid, boolean), public.my_friends() to authenticated;

-- ===================== v64 : classements =====================
-- un meilleur score par joueur et par classement ; lu et écrit seulement par les fonctions ci-dessous
create table if not exists public.scores (
  user_id uuid not null references auth.users (id) on delete cascade,
  board text not null check (board in ('circuit', 'fortune', 'poursuite', 'serie')),
  value double precision not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, board)
);
alter table public.scores enable row level security;   -- aucune règle : accès direct interdit

-- enregistre un score s'il bat le précédent (circuit : le plus petit temps ; les autres : le plus grand) ; renvoie le meilleur
create or replace function public.submit_score(b text, v double precision) returns double precision
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cur double precision;
begin
  if me is null then raise exception 'non connecté'; end if;
  if v is null or v <> v then raise exception 'valeur invalide'; end if;
  if b = 'circuit' then if v < 20 or v > 3600 then raise exception 'valeur invalide'; end if;
  elsif b = 'fortune' then if v < 0 or v > 1e10 then raise exception 'valeur invalide'; end if;
  elsif b = 'poursuite' then if v < 0 or v > 36000 then raise exception 'valeur invalide'; end if;
  elsif b = 'serie' then if v < 0 or v > 5000 then raise exception 'valeur invalide'; end if;
  else raise exception 'classement inconnu'; end if;
  select value into cur from public.scores where user_id = me and board = b;
  if cur is null then insert into public.scores (user_id, board, value) values (me, b, v); return v; end if;
  if (b = 'circuit' and v < cur) or (b <> 'circuit' and v > cur) then
    update public.scores set value = v, updated_at = now() where user_id = me and board = b; return v;
  end if;
  return cur;
end; $$;

-- les n premiers (pseudo + score), plus ma ligne si je suis plus loin ; visible sans compte
create or replace function public.top_scores(b text, n int default 50) returns table (rank bigint, pseudo text, value double precision, is_me boolean)
language sql security definer set search_path = public stable as $$
  with r as (
    select s.user_id, p.pseudo, s.value,
           rank() over (order by case when b = 'circuit' then s.value end asc, case when b <> 'circuit' then s.value end desc) as rk
    from public.scores s join public.profiles p on p.user_id = s.user_id
    where s.board = b
  )
  select rk, pseudo, value, (user_id = auth.uid()) from r
  where rk <= least(greatest(coalesce(n, 50), 1), 100) or user_id = auth.uid()
  order by rk limit 101;
$$;

-- le même classement entre moi et mes amis acceptés
create or replace function public.friend_scores(b text) returns table (rank bigint, pseudo text, value double precision, is_me boolean)
language sql security definer set search_path = public stable as $$
  with ids as (
    select auth.uid() as id
    union select friend_id from public.friends where user_id = auth.uid() and status = 'accepted'
    union select user_id from public.friends where friend_id = auth.uid() and status = 'accepted'
  ), r as (
    select s.user_id, p.pseudo, s.value,
           rank() over (order by case when b = 'circuit' then s.value end asc, case when b <> 'circuit' then s.value end desc) as rk
    from public.scores s join public.profiles p on p.user_id = s.user_id
    where s.board = b and s.user_id in (select id from ids)
  )
  select rk, pseudo, value, (user_id = auth.uid()) from r order by rk limit 100;
$$;
revoke all on function public.submit_score(text, double precision), public.friend_scores(text) from public, anon;
grant execute on function public.submit_score(text, double precision), public.friend_scores(text) to authenticated;
grant execute on function public.top_scores(text, int) to anon, authenticated;

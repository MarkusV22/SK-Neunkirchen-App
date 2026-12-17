-- SK FWT Neunkirchen – Datenbankschema für Supabase
-- Im Supabase-Dashboard unter "SQL Editor" komplett ausführen.
-- IDs sind Text, damit die IDs aus Base44 bei der Migration erhalten bleiben.

-- ---------------------------------------------------------------
-- Benutzer & Rollen
-- ---------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_date timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------------------------------------------------------------
-- Tabellen (Feldnamen wie in der Base44-App)
-- ---------------------------------------------------------------
create table if not exists public.players (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  birthdate date,
  nationality text,
  photo_url text,
  member_since date,
  member_until date,
  active boolean default true,
  is_non_player boolean default false,
  is_substitute boolean not null default false,
  balance numeric(10,2) default 0,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table if not exists public.opponents (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  location text,
  notes text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table if not exists public.games (
  id text primary key default gen_random_uuid()::text,
  date date,
  season text,
  status text default 'gespielt' check (status in ('geplant', 'gespielt')),
  opponent text,
  location text,
  competition text,
  home_away text check (home_away in ('heim', 'auswaerts')),
  opponent_total numeric default 0,
  exclude_from_penalties boolean default false,
  kegel_only boolean default false,
  participants jsonb default '[]'::jsonb,      -- Internationaler Pokal: Nationen
  placement numeric,
  player_results jsonb default '[]'::jsonb,    -- Einzelergebnisse inkl. Einwechslungen
  total_volle numeric default 0,
  total_abraeumen numeric default 0,
  total_gesamt numeric default 0,
  total_fehlwurf numeric default 0,
  total_neuner numeric default 0,
  total_satzpunkte numeric default 0,
  total_mannschaftspunkte numeric default 0,
  total_bahnen_unter_140 numeric default 0,
  opponent_satzpunkte numeric default 0,
  opponent_mannschaftspunkte numeric default 0,
  result text check (result in ('win', 'draw', 'loss')),
  oeskb_id text unique,                       -- Spielbericht-ID im ÖSKB-Ergebnisdienst
  details_missing boolean not null default false, -- ÖSKB-Import: Volle/Abräumen/9er fehlen noch
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index if not exists games_season_idx on public.games(season);

create table if not exists public.penalties (
  id text primary key default gen_random_uuid()::text,
  player_id text references public.players(id) on delete cascade,
  player_name text,
  game_id text references public.games(id) on delete cascade,
  type text check (type in ('fehlwurf', 'bahn_unter_140', 'keine_100_neuner', 'manuell')),
  description text,
  amount numeric(10,2) not null default 0,
  paid boolean default false,
  date date,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index if not exists penalties_player_idx on public.penalties(player_id);
create index if not exists penalties_game_idx on public.penalties(game_id);

create table if not exists public.payments (
  id text primary key default gen_random_uuid()::text,
  player_id text references public.players(id) on delete cascade,
  player_name text,
  amount numeric(10,2) not null default 0,
  date date,
  description text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table if not exists public.penalty_settings (
  id text primary key default gen_random_uuid()::text,
  season text unique not null,
  fehlwurf_amount numeric(10,2) default 3,
  bahn_unter_140_amount numeric(10,2) default 2,
  keine_100_neuner_amount numeric(10,2) default 3,
  keine_100_neuner_threshold numeric default 100,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table if not exists public.season_locks (
  id text primary key default gen_random_uuid()::text,
  season text unique not null,
  locked_at date,
  locked_by text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table if not exists public.cashbook_entries (
  id text primary key default gen_random_uuid()::text,
  date date,
  type text check (type in ('einnahme', 'ausgabe')),
  category text,
  description text,
  amount numeric(10,2) not null default 0,
  player_id text,
  player_name text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

-- updated_date automatisch setzen
create or replace function public.touch_updated_date()
returns trigger language plpgsql as $$
begin new.updated_date = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['players','opponents','games','penalties','payments','penalty_settings','season_locks','cashbook_entries']
  loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s', t);
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_date()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------
-- Zugriffsrechte (Row Level Security)
--   * Spieler, Spiele, Gegner, Saison-Sperren, Strafen-Einstellungen:
--     für alle lesbar (wie bisher die Statistik-Seiten)
--   * Strafen, Zahlungen, Kassenbuch: nur für angemeldete Mitglieder
--   * Schreiben: nur Admins
-- Wer alles nur für Angemeldete sichtbar haben will, ersetzt unten
-- "to anon, authenticated" durch "to authenticated".
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
drop policy if exists "profile lesen" on public.profiles;
create policy "profile lesen" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists "profile admin" on public.profiles;
create policy "profile admin" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['players','opponents','games','season_locks','penalty_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lesen" on public.%I', t);
    execute format('create policy "lesen" on public.%I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "admin schreiben" on public.%I', t);
    execute format('create policy "admin schreiben" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
  foreach t in array array['penalties','payments','cashbook_entries']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lesen" on public.%I', t);
    execute format('create policy "lesen" on public.%I for select to authenticated using (true)', t);
    execute format('drop policy if exists "admin schreiben" on public.%I', t);
    execute format('create policy "admin schreiben" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Neue Supabase-Projekte geben Tabellen nicht mehr automatisch für die
-- Data API frei. Die RLS-Policies oben regeln trotzdem, wer was darf.
grant usage on schema public to anon, authenticated;
grant select on public.players, public.opponents, public.games, public.season_locks, public.penalty_settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------
-- Dateispeicher für Spielerfotos und Logo
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('public-files', 'public-files', true)
on conflict (id) do nothing;

drop policy if exists "dateien lesen" on storage.objects;
create policy "dateien lesen" on storage.objects for select to anon, authenticated
  using (bucket_id = 'public-files');
drop policy if exists "dateien admin" on storage.objects;
create policy "dateien admin" on storage.objects for all to authenticated
  using (bucket_id = 'public-files' and public.is_admin())
  with check (bucket_id = 'public-files' and public.is_admin());

-- ---------------------------------------------------------------
-- Nach dem ersten Login: sich selbst zum Admin machen
--   update public.profiles set role = 'admin' where email = 'deine@mail.at';
-- ---------------------------------------------------------------

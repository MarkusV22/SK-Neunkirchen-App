-- SK FWT Neunkirchen: Schema + komplette Datenübernahme aus Base44
-- Im Supabase-Dashboard: SQL Editor -> New query -> alles einfügen -> Run.
-- Kann gefahrlos mehrfach ausgeführt werden (vorhandene Einträge werden aktualisiert).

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


-- ===============================================================
-- Datenübernahme aus Base44 (lädt die Daten direkt aus der alten App)
-- ===============================================================
create extension if not exists http with schema extensions;

create or replace function public._b44(entity text) returns jsonb
language plpgsql as $f$
declare r extensions.http_response;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '60');
  select * into r from extensions.http_get('https://base44.app/api/apps/6925816a2873a6c9c5b9230b/entities/' || entity || '?limit=10000');
  if r.status <> 200 then raise exception 'Base44 % : HTTP %', entity, r.status; end if;
  -- leere Texte wie in der App als "kein Wert" behandeln
  return (select coalesce(jsonb_agg((select coalesce(jsonb_object_agg(k, case when v = '""'::jsonb then 'null'::jsonb else v end), '{}'::jsonb) from jsonb_each(e) x(k, v))), '[]'::jsonb)
          from jsonb_array_elements(r.content::jsonb) e);
end $f$;

create temp table _b44_raw (entity text primary key, data jsonb);
insert into _b44_raw select e, public._b44(e) from unnest(array['Player', 'Opponent', 'Game', 'Penalty', 'Payment', 'PenaltySettings', 'SeasonLock', 'CashbookEntry']) e;

insert into public.players (id, name, birthdate, nationality, photo_url, member_since, member_until, active, is_non_player, balance, created_date, updated_date)
select r.id, r.name, r.birthdate, r.nationality, r.photo_url, r.member_since, r.member_until, coalesce(r.active, true), coalesce(r.is_non_player, false), coalesce(r.balance, 0), coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.players, _b44_raw.data) r
where _b44_raw.entity = 'Player'
on conflict (id) do update set name = excluded.name, birthdate = excluded.birthdate, nationality = excluded.nationality, photo_url = excluded.photo_url, member_since = excluded.member_since, member_until = excluded.member_until, active = excluded.active, is_non_player = excluded.is_non_player, balance = excluded.balance;

insert into public.opponents (id, name, location, notes, created_date, updated_date)
select r.id, r.name, r.location, r.notes, coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.opponents, _b44_raw.data) r
where _b44_raw.entity = 'Opponent'
on conflict (id) do update set name = excluded.name, location = excluded.location, notes = excluded.notes;

insert into public.games (id, date, season, status, opponent, location, competition, home_away, opponent_total, exclude_from_penalties, kegel_only, participants, placement, player_results, total_volle, total_abraeumen, total_gesamt, total_fehlwurf, total_neuner, total_satzpunkte, total_mannschaftspunkte, total_bahnen_unter_140, opponent_satzpunkte, opponent_mannschaftspunkte, result, created_date, updated_date)
select r.id, r.date, r.season, coalesce(r.status, 'gespielt'), r.opponent, r.location, r.competition, r.home_away, coalesce(r.opponent_total, 0), coalesce(r.exclude_from_penalties, false), coalesce(r.kegel_only, false), coalesce(r.participants, '[]'::jsonb), r.placement, coalesce(r.player_results, '[]'::jsonb), coalesce(r.total_volle, 0), coalesce(r.total_abraeumen, 0), coalesce(r.total_gesamt, 0), coalesce(r.total_fehlwurf, 0), coalesce(r.total_neuner, 0), coalesce(r.total_satzpunkte, 0), coalesce(r.total_mannschaftspunkte, 0), coalesce(r.total_bahnen_unter_140, 0), coalesce(r.opponent_satzpunkte, 0), coalesce(r.opponent_mannschaftspunkte, 0), r.result, coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.games, _b44_raw.data) r
where _b44_raw.entity = 'Game'
on conflict (id) do update set date = excluded.date, season = excluded.season, status = excluded.status, opponent = excluded.opponent, location = excluded.location, competition = excluded.competition, home_away = excluded.home_away, opponent_total = excluded.opponent_total, exclude_from_penalties = excluded.exclude_from_penalties, kegel_only = excluded.kegel_only, participants = excluded.participants, placement = excluded.placement, player_results = excluded.player_results, total_volle = excluded.total_volle, total_abraeumen = excluded.total_abraeumen, total_gesamt = excluded.total_gesamt, total_fehlwurf = excluded.total_fehlwurf, total_neuner = excluded.total_neuner, total_satzpunkte = excluded.total_satzpunkte, total_mannschaftspunkte = excluded.total_mannschaftspunkte, total_bahnen_unter_140 = excluded.total_bahnen_unter_140, opponent_satzpunkte = excluded.opponent_satzpunkte, opponent_mannschaftspunkte = excluded.opponent_mannschaftspunkte, result = excluded.result;

insert into public.penalties (id, player_id, player_name, game_id, type, description, amount, paid, date, created_date, updated_date)
select r.id, r.player_id, r.player_name, case when r.game_id in (select id from public.games) then r.game_id end, r.type, r.description, coalesce(r.amount, 0), coalesce(r.paid, false), r.date, coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.penalties, _b44_raw.data) r
where _b44_raw.entity = 'Penalty' and r.player_id in (select id from public.players)
on conflict (id) do update set player_id = excluded.player_id, player_name = excluded.player_name, game_id = excluded.game_id, type = excluded.type, description = excluded.description, amount = excluded.amount, paid = excluded.paid, date = excluded.date;

insert into public.payments (id, player_id, player_name, amount, date, description, created_date, updated_date)
select r.id, r.player_id, r.player_name, coalesce(r.amount, 0), r.date, r.description, coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.payments, _b44_raw.data) r
where _b44_raw.entity = 'Payment' and r.player_id in (select id from public.players)
on conflict (id) do update set player_id = excluded.player_id, player_name = excluded.player_name, amount = excluded.amount, date = excluded.date, description = excluded.description;

insert into public.penalty_settings (id, season, fehlwurf_amount, bahn_unter_140_amount, keine_100_neuner_amount, keine_100_neuner_threshold, created_date, updated_date)
select r.id, r.season, coalesce(r.fehlwurf_amount, 3), coalesce(r.bahn_unter_140_amount, 2), coalesce(r.keine_100_neuner_amount, 3), coalesce(r.keine_100_neuner_threshold, 100), coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.penalty_settings, _b44_raw.data) r
where _b44_raw.entity = 'PenaltySettings'
on conflict (id) do update set season = excluded.season, fehlwurf_amount = excluded.fehlwurf_amount, bahn_unter_140_amount = excluded.bahn_unter_140_amount, keine_100_neuner_amount = excluded.keine_100_neuner_amount, keine_100_neuner_threshold = excluded.keine_100_neuner_threshold;

insert into public.season_locks (id, season, locked_at, locked_by, created_date, updated_date)
select r.id, r.season, r.locked_at, r.locked_by, coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.season_locks, _b44_raw.data) r
where _b44_raw.entity = 'SeasonLock'
on conflict (id) do update set season = excluded.season, locked_at = excluded.locked_at, locked_by = excluded.locked_by;

insert into public.cashbook_entries (id, date, type, category, description, amount, player_id, player_name, created_date, updated_date)
select r.id, r.date, r.type, r.category, r.description, coalesce(r.amount, 0), r.player_id, r.player_name, coalesce(r.created_date, now()), coalesce(r.updated_date, now())
from _b44_raw, jsonb_populate_recordset(null::public.cashbook_entries, _b44_raw.data) r
where _b44_raw.entity = 'CashbookEntry'
on conflict (id) do update set date = excluded.date, type = excluded.type, category = excluded.category, description = excluded.description, amount = excluded.amount, player_id = excluded.player_id, player_name = excluded.player_name;

drop function public._b44(text);

-- Ergebnis: so viele Einträge sind jetzt in der Datenbank
-- (erwartet Stand 13.12.2026: 13 Spieler, 19 Gegner, 38 Spiele, 397 Strafen, 69 Zahlungen, 2 Einstellungen, 1 Sperre, 6 Kassenbuch)
select 'Spieler' as tabelle, count(*) from public.players
union all select 'Gegner', count(*) from public.opponents
union all select 'Spiele', count(*) from public.games
union all select 'Strafen', count(*) from public.penalties
union all select 'Zahlungen', count(*) from public.payments
union all select 'Strafen-Einstellungen', count(*) from public.penalty_settings
union all select 'Saison-Sperren', count(*) from public.season_locks
union all select 'Kassenbuch', count(*) from public.cashbook_entries
union all select 'In Base44 übersprungen (Strafen/Zahlungen ohne Spieler)',
  (select (jsonb_array_length(a.data) + jsonb_array_length(b.data)) from _b44_raw a, _b44_raw b where a.entity = 'Penalty' and b.entity = 'Payment')
  - (select count(*) from public.penalties) - (select count(*) from public.payments);

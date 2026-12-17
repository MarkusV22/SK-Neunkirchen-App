-- Ergänzungsspieler: zahlen nur persönliche Strafen (Fehlwürfe, Bahnen unter 140),
-- keine Mannschaftsstrafen (Neuner-Schwelle). Einmalig im Supabase SQL Editor ausführen.
alter table public.players add column if not exists is_substitute boolean not null default false;

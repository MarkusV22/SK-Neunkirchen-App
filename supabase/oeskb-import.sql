-- ÖSKB-Import: einmal im Supabase SQL Editor ausführen.
-- oeskb_id = ID des Spielberichts im ÖSKB-Ergebnisdienst (verhindert doppelte Importe)
-- details_missing = Volle/Abräumen/9er fehlen noch (stehen nicht im ÖSKB-Spielbericht)
alter table public.games add column if not exists oeskb_id text unique;
alter table public.games add column if not exists details_missing boolean not null default false;
notify pgrst, 'reload schema';

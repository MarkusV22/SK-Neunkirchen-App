-- Neuner-Strafen bereinigen, die Spieler bekommen haben, die am Spieltag nicht
-- (mehr/noch nicht) Mitglied waren. Im Supabase SQL Editor ausführen.

-- SCHRITT 1: Vorschau. Nur diesen Teil markieren und "Run" klicken.
select pe.player_name, pe.date, pe.amount, pe.paid, pl.member_since, pl.member_until
from public.penalties pe
join public.players pl on pl.id = pe.player_id
where pe.type = 'keine_100_neuner'
  and (pl.is_non_player
       or pl.active = false
       or (pl.member_since is not null and pl.member_since > pe.date)
       or (pl.member_until is not null and pl.member_until < pe.date))
order by pe.player_name, pe.date;

-- SCHRITT 2: Löschen und Guthaben neu verrechnen (wie in der App: Einzahlungen
-- decken die ältesten Strafen zuerst). Erst ausführen, wenn die Vorschau stimmt.
do $$
declare
  pid text; credit numeric; pen record;
begin
  create temp table affected on commit drop as
    select distinct pe.player_id from public.penalties pe
    join public.players pl on pl.id = pe.player_id
    where pe.type = 'keine_100_neuner'
      and (pl.is_non_player or pl.active = false
           or (pl.member_since is not null and pl.member_since > pe.date)
           or (pl.member_until is not null and pl.member_until < pe.date));

  delete from public.penalties pe using public.players pl
  where pl.id = pe.player_id and pe.type = 'keine_100_neuner'
    and (pl.is_non_player or pl.active = false
         or (pl.member_since is not null and pl.member_since > pe.date)
         or (pl.member_until is not null and pl.member_until < pe.date));

  for pid in select player_id from affected loop
    select coalesce(sum(amount), 0) into credit from public.payments where player_id = pid;
    for pen in select id, amount, paid from public.penalties where player_id = pid order by date nulls first loop
      if credit >= pen.amount then
        if not pen.paid then update public.penalties set paid = true where id = pen.id; end if;
        credit := credit - pen.amount;
      elsif pen.paid then
        update public.penalties set paid = false where id = pen.id;
      end if;
    end loop;
    update public.players set balance = round(credit, 2) where id = pid;
  end loop;
end $$;

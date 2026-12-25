# SK FWT Neunkirchen – Vereinsmanager (ohne Base44)

Neubau der Base44-App `neunkirchen.base44.app` mit **React + Vite + Tailwind** und **Supabase** (Datenbank, Login, Dateispeicher). Das Auslesen von Spielberichten per Foto läuft über **Claude** (Anthropic API) in einer Supabase Edge Function.

## Was die App kann (wie bisher)

- **Spieler**: Mitglieder mit Foto, Geburtsdatum, Nationalität, Ein-/Austritt, „Kein Spieler“
- **Spiele**: Termine und Spielberichte, 6er/8er-Aufstellung, Gastspieler, Einwechslungen, Pokal „nur Kegel“, Internationaler Pokal mit Nationen-Tabelle, Autosave
- **Spielbericht vom Foto**: Datum, Heim/Auswärts, Gegner und Einzelergebnisse werden automatisch eingetragen
- **Gegner & Spielorte**
- **Statistiken**: Spieler-Schnitte (Einwechslungen anteilig), Stärken-Profil, Vergleich, Detailtabelle; Mannschaftsübersicht Heim/Auswärts/Wettbewerb
- **Mannschaftskasse**: automatische Strafen (Fehlwurf, Bahn < 140, zu wenige 9er), manuelle Strafen, Einzahlungen mit Guthaben-Verrechnung, Kassenbuch, Strafenhöhen pro Saison
- **Saison abschließen** (sperrt Bearbeitung)

## Was sich geändert hat

| Base44 | Neu |
|---|---|
| Base44 Login, Rolle `admin` | Supabase Login per E-Mail-Link, Rolle in Tabelle `profiles` |
| Entities | Postgres-Tabellen (gleiche Feldnamen, alte IDs bleiben erhalten) |
| `Core.UploadFile` | Supabase Storage, Bucket `public-files` |
| `Core.InvokeLLM` | Edge Function `scan-report` mit Claude |
| Daten öffentlich lesbar | Kasse (Strafen, Zahlungen, Kassenbuch) nur für angemeldete Mitglieder, Schreiben nur für Admins |

Außerdem: Die **Strafenhöhen aus den Einstellungen werden jetzt wirklich verwendet** (vorher waren 3 € / 2 € / 3 € fest im Code, die Einstellungen hatten keine Wirkung). Die gespeicherten Werte sind dieselben, es ändert sich also nichts an bestehenden Beträgen.

## Einrichtung (ca. 20 Minuten)

### 1. Supabase-Projekt anlegen
1. Auf [supabase.com](https://supabase.com) kostenlos registrieren und ein Projekt anlegen (Region: Frankfurt).
2. Im Dashboard **SQL Editor** öffnen, den Inhalt von `supabase/schema.sql` einfügen und ausführen.
3. Unter **Authentication → URL Configuration** die spätere Adresse der App als *Site URL* eintragen (für lokale Tests `http://localhost:5173`).

### 2. Projekt lokal starten
Voraussetzung: [Node.js](https://nodejs.org) ab Version 20.

```bash
npm install
cp .env.example .env      # dann die Werte aus Supabase → Project Settings → API eintragen
npm run migrate           # übernimmt alle Daten + Fotos aus Base44 und legt eine Sicherung an
npm run dev               # App läuft auf http://localhost:5173
```

### 3. Admin werden
1. In der App auf **Anmelden** klicken und den E-Mail-Link öffnen.
2. Im Supabase **SQL Editor** ausführen:
   ```sql
   update public.profiles set role = 'admin' where email = 'deine@mail.at';
   ```
3. Neu laden: Jetzt sind alle Bearbeiten-Knöpfe da. Weitere Admins genauso.

### 4. Foto-Auslesen aktivieren (optional)
Braucht einen API-Schlüssel von Anthropic ([platform.claude.com](https://platform.claude.com) → API Keys). Ein Spielbericht kostet nur wenige Cent.

```bash
npx supabase login
npx supabase link --project-ref DEIN-PROJEKT-REF
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
npx supabase functions deploy scan-report
```

### 5. Veröffentlichen
Am einfachsten über [Vercel](https://vercel.com) oder [Netlify](https://netlify.com) (beide gratis):
- Repository verbinden, Build-Befehl `npm run build`, Ausgabeordner `dist`
- Umgebungsvariablen `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` eintragen
- Damit Direktlinks wie `/Games` funktionieren: bei Netlify liegt `public/_redirects` bei, bei Vercel `vercel.json`.
- Die neue Adresse in Supabase unter *Authentication → URL Configuration* als Site URL eintragen.

## ÖSKB-Import

Neue Spiele der 1. Herren (Superliga Herren, MS Cup Herren) werden aus dem
öffentlichen [ÖSKB-Ergebnisdienst](https://www.oeskb.at/app/#/Ergebnisdienst/Verband/NationaleLigen?itemId=1_6)
übernommen, sobald beide Vereine den Spielbericht bestätigt haben. Das passiert
automatisch, wenn ein Admin die Seite "Spiele" öffnet (Knopf "Prüfen" für einen neuen Versuch).

- Übernommen werden Datum, Gegner, Heim/Auswärts, Gegner-Holz und pro Spieler
  Gesamt, Fehlwürfe, SP, MP und Bahnen unter 140 (Wechsel vor der Einspielzeit inklusive).
- Volle, Abräumen und 9er stehen nicht im ÖSKB-Spielbericht. Solche Spiele sind mit
  "9er fehlen" markiert; die 9er-Strafe wird erst nach dem Ergänzen im Formular berechnet.
- Bereits eingetragene Spiele (gleiches Datum und Gegner) werden nur verknüpft, nicht überschrieben.
- Kommende Spiele aus dem ÖSKB-Spielplan werden als "geplant" eingetragen; Terminverschiebungen
  werden übernommen, und nach der Bestätigung füllt der Import das geplante Spiel aus.
- Einmalig nötig: `supabase/oeskb-import.sql` im SQL Editor ausführen.
- Code: `src/lib/oeskb.js`, Ligen-Liste dort in `LEAGUES`.

## Ergänzungsspieler

Spieler können in der Spielerbearbeitung als **Ergänzungsspieler** markiert werden. Sie spielen
mit und zahlen persönliche Strafen (Fehlwürfe, Bahnen unter 140), aber nicht die Mannschaftsstrafe
für zu wenige Neuner. Einmalig nötig: `supabase/ergaenzungsspieler.sql` im SQL Editor ausführen.

## Supabase wach halten

Supabase pausiert kostenlose Projekte, wenn die Datenbank etwa eine Woche kaum genutzt wird. Vercel ruft
deshalb dreimal am Tag `/api/keepalive` auf (`api/keepalive.js`, Zeiten in UTC unter `crons` in `vercel.json`).
Jeder Aufruf liest je eine ID aus fünf Tabellen und ändert nichts. Eine Garantie ist das nicht, die
gibt es nur mit einem bezahlten Supabase-Tarif. Test: `/api/keepalive` im Browser öffnen, es muss `"ok":true` erscheinen.
Ein bereits pausiertes Projekt muss im Supabase-Dashboard fortgesetzt werden.

## Projektstruktur

```
api/keepalive.js   regelmäßiger Datenbankzugriff (Vercel Cron)
src/
  lib/         Datenzugriff (db.js), Login, Saison-, Spiel- und Strafenlogik
  components/  UI-Bausteine, Spielformular, Nationen-Tabelle, Kasse
  pages/       die 10 Seiten der App + Login
supabase/
  schema.sql                 Tabellen, Rechte, Speicher
  functions/scan-report/     KI-Auslesen von Spielberichten
scripts/migrate-from-base44.mjs   Datenübernahme
```

// Supabase Edge Function: liest einen Spielbericht/Wurfzettel vom Foto aus.
// Ersetzt Base44 "Core.InvokeLLM". Nur für Admins.
// Secrets: ANTHROPIC_API_KEY (supabase secrets set ANTHROPIC_API_KEY=...)
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PROMPT = `Du bist ein Experte für das Auslesen von Kegel-Wurfzetteln und offiziellen Spielberichten.

Analysiere dieses Bild und extrahiere die Daten für SK FWT-Composites NK (unsere Mannschaft).

Es gibt zwei mögliche Formate:

FORMAT 1 - OFFIZIELLER SPIELBERICHT (häufiger):
- Ganz oben der Titel "Spielbericht", in der 2. Zeile das DATUM (z.B. "Sa., 31.01.2026, 14:15")
- Links steht die Heim-Mannschaft, rechts die Gast-Mannschaft
- SK FWT-Composites NK (auch "SK FWT Neunkirchen" oder "SK FWT-Composites Neunkirchen") kann links ODER rechts stehen
- Pro Spieler gibt es diese Spalten:
  * Name/Pass
  * FW = Fehlwürfe
  * 1.D, 2.D, 3.D, 4.D = 4 Bahnen (oben: Kegel, unten: 0 oder 1 für den Satzpunkt)
  * Kegel SP = Gesamtkegel und Satzpunkte
  * MP = Mannschaftspunkt (0 oder 1)
- Bahnen unter 140: zähle bei den 4 Bahnen, wie viele weniger als 140 Kegel haben
- Unten bei "Mannschaftsleistung": Gesamtholz beider Mannschaften (links Heim, rechts Gast)
- Volle, Abräumen und 9er stehen NICHT im Spielbericht: setze diese auf 0

FORMAT 2 - WURFZETTEL:
- Zeigt alle Details direkt: Volle, Abräumen, Gesamt, FW, 9er, SP, MP, <140

AUFGABE:
1. Datum als YYYY-MM-DD
2. Steht SK FWT links (Heim), ist is_home_game true, sonst false
3. Name der gegnerischen Mannschaft (nicht SK FWT)
4. Nur für SK FWT, in der Reihenfolge des Berichts: Spielername, Fehlwürfe, Gesamt, Satzpunkte, Mannschaftspunkte, Bahnen unter 140, sowie Volle, Abräumen und 9er (falls sichtbar, sonst 0)
5. Gesamtholz des Gegners

Namen können abgekürzt sein. Wenn ein Wert nicht lesbar ist, setze 0.`

const num = { type: 'number' }
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['game_date', 'is_home_game', 'opponent_name', 'opponent_total', 'players'],
  properties: {
    game_date: { type: 'string', description: 'Datum im Format YYYY-MM-DD, leer wenn nicht lesbar' },
    is_home_game: { type: 'boolean' },
    opponent_name: { type: 'string' },
    opponent_total: num,
    players: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'volle', 'abraeumen', 'gesamt', 'fehlwurf', 'neuner', 'satzpunkte', 'mannschaftspunkte', 'bahnen_unter_140'],
        properties: {
          name: { type: 'string' }, volle: num, abraeumen: num, gesamt: num, fehlwurf: num, neuner: num,
          satzpunkte: num, mannschaftspunkte: num, bahnen_unter_140: num,
        },
      },
    },
  },
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    // Nur angemeldete Admins dürfen die (kostenpflichtige) KI aufrufen
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: isAdmin, error: roleError } = await supabase.rpc('is_admin')
    if (roleError || !isAdmin) return json({ error: 'Nur Admins dürfen Spielberichte auslesen.' }, 403)

    const { image, media_type = 'image/jpeg' } = await req.json()
    if (!image) return json({ error: 'Kein Bild übergeben.' }, 400)

    const client = new Anthropic() // liest ANTHROPIC_API_KEY
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type, data: image } },
          { type: 'text', text: PROMPT },
        ],
      }],
    })

    if (response.stop_reason === 'refusal') return json({ error: 'Das Bild konnte nicht ausgewertet werden.' }, 422)
    const text = response.content.find((b) => b.type === 'text')
    if (!text || text.type !== 'text') return json({ error: 'Keine Antwort erhalten.' }, 502)
    return json(JSON.parse(text.text))
  } catch (e) {
    console.error(e)
    return json({ error: e instanceof Error ? e.message : 'Unbekannter Fehler' }, 500)
  }
})

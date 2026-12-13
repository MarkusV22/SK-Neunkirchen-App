export const COMPETITIONS = {
  vorbereitung: { label: 'Vorbereitung', color: 'bg-slate-100 text-slate-700' },
  meisterschaft: { label: 'Meisterschaft', color: 'bg-blue-100 text-blue-700' },
  championsleague: { label: 'Champions League', color: 'bg-purple-100 text-purple-700' },
  pokal: { label: 'Pokal', color: 'bg-amber-100 text-amber-700' },
  freundschaft: { label: 'Freundschaftsspiel', color: 'bg-green-100 text-green-700' },
  internationaler_pokal: { label: 'Internationaler Pokal', color: 'bg-indigo-100 text-indigo-700' },
  welt_europa_nbc_pokal: { label: 'Welt/Europa/NBC Pokal', color: 'bg-rose-100 text-rose-700' },
}

export const PENALTY_TYPES = {
  fehlwurf: { label: 'Fehlwurf', color: 'bg-red-50 text-red-700 border-red-200' },
  bahn_unter_140: { label: 'Bahn <140', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  keine_100_neuner: { label: 'Zu wenige 9er', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  manuell: { label: 'Manuell', color: 'bg-slate-50 text-slate-700 border-slate-200' },
}

export const CASHBOOK_CATEGORIES = {
  strafe: { label: 'Strafe', color: 'bg-red-100 text-red-700' },
  mitgliedsbeitrag: { label: 'Mitgliedsbeitrag', color: 'bg-blue-100 text-blue-700' },
  spende: { label: 'Spende', color: 'bg-emerald-100 text-emerald-700' },
  sonstiges: { label: 'Sonstiges', color: 'bg-slate-100 text-slate-700' },
  material: { label: 'Material', color: 'bg-purple-100 text-purple-700' },
  feier: { label: 'Feier/Event', color: 'bg-pink-100 text-pink-700' },
  fahrtkosten: { label: 'Fahrtkosten', color: 'bg-orange-100 text-orange-700' },
  startgebuehr: { label: 'Startgebühr', color: 'bg-cyan-100 text-cyan-700' },
}

export const STAT_FIELDS = ['volle', 'abraeumen', 'gesamt', 'fehlwurf', 'neuner', 'satzpunkte', 'mannschaftspunkte', 'bahnen_unter_140']

export const STAT_LABELS = {
  volle: 'Volle', abraeumen: 'Abräumen', gesamt: 'Gesamt', fehlwurf: 'Fehlwurf',
  neuner: '9er', satzpunkte: 'Satzpunkte', mannschaftspunkte: 'MP', bahnen_unter_140: 'Bahnen <140',
}

export const NATIONS = ['Österreich', 'Bosnien', 'Kroatien', 'Tschechien', 'Dänemark', 'Estland', 'Frankreich', 'Deutschland', 'Ungarn', 'Italien', 'Nord Mazedonien', 'Polen', 'Rumänien', 'Serbien', 'Slowakei', 'Slowenien', 'Schweden']
export const NATION_PLAYERS = 6

export const HOME_LOCATION = 'Neunkirchen'
export const TEAM_NAME = 'SK FWT Neunkirchen'

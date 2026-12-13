const CODES = {
  deutschland: 'de', germany: 'de', österreich: 'at', austria: 'at', schweiz: 'ch', switzerland: 'ch', italien: 'it', italy: 'it',
  frankreich: 'fr', france: 'fr', spanien: 'es', spain: 'es', portugal: 'pt', niederlande: 'nl', holland: 'nl', belgien: 'be',
  polen: 'pl', poland: 'pl', tschechien: 'cz', slowakei: 'sk', slovakia: 'sk', ungarn: 'hu', hungary: 'hu', kroatien: 'hr', croatia: 'hr',
  slowenien: 'si', slovenia: 'si', serbien: 'rs', serbia: 'rs', bosnien: 'ba', bosnia: 'ba', türkei: 'tr', turkey: 'tr', griechenland: 'gr',
  rumänien: 'ro', romania: 'ro', bulgarien: 'bg', ukraine: 'ua', russland: 'ru', england: 'gb-eng', großbritannien: 'gb', uk: 'gb',
  usa: 'us', brasilien: 'br', dänemark: 'dk', denmark: 'dk', schweden: 'se', sweden: 'se', norwegen: 'no', finnland: 'fi',
  irland: 'ie', schottland: 'gb-sct', luxemburg: 'lu', liechtenstein: 'li', albanien: 'al', nordmazedonien: 'mk', 'nord mazedonien': 'mk',
  kosovo: 'xk', montenegro: 'me', moldawien: 'md', litauen: 'lt', lettland: 'lv', estland: 'ee', estonia: 'ee',
}
const SIZES = { sm: 'w-4 h-3', md: 'w-6 h-4', lg: 'w-8 h-6' }

export default function Flag({ country, size = 'md' }) {
  if (!country) return null
  const code = CODES[country.toLowerCase()]
  if (!code) return <span className="text-xs text-slate-500">{country}</span>
  return <img src={`https://flagcdn.com/${code}.svg`} alt={country} title={country} className={`${SIZES[size]} rounded-sm object-cover shadow-sm`} />
}

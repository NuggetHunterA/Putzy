// Spielregeln von Putzy: Elemente, Monster, XP, Level und Fälligkeit.

export type Element = 'wasser' | 'feuer' | 'natur' | 'luft' | 'licht'
// Monster können zusätzlich ohne Element sein (Wichti). Aufgaben haben immer eines der fünf.
export type MonsterElement = Element | 'ohne'
export type Effort = 'K' | 'M' | 'G'
export type Person = 'adrian' | 'ulrike'

export const PEOPLE: Record<Person, string> = { adrian: 'Adrian', ulrike: 'Ulrike' }

// soft/strong: Elementfarbe. bg/hi: Gegenfarbe als Hintergrund hinter dem Monster, damit es sich abhebt.
export const ELEMENTS: Record<MonsterElement, { name: string; soft: string; strong: string; bg: string; hi: string }> = {
  wasser: { name: 'Wasser', soft: '#7FD8F7', strong: '#3EC1F3', bg: '#FFC93C', hi: '#FFE89A' },
  feuer: { name: 'Feuer', soft: '#FF8A6B', strong: '#FF5A3C', bg: '#1F2B66', hi: '#3A4C9E' },
  natur: { name: 'Natur', soft: '#B7E39A', strong: '#5BC44A', bg: '#B9A3F5', hi: '#E1D6FF' },
  luft: { name: 'Luft', soft: '#E9D5FF', strong: '#9B7BFF', bg: '#8FE3C6', hi: '#D2F7EA' },
  licht: { name: 'Licht', soft: '#FFE89A', strong: '#FFD23F', bg: '#3B2A6B', hi: '#6A52B0' },
  ohne: { name: 'Ohne Element', soft: '#E4E6EF', strong: '#9AA1BA', bg: '#A9AFC6', hi: '#F4F1FA' },
}

export const TASK_ELEMENTS: Element[] = ['wasser', 'feuer', 'natur', 'luft', 'licht']

export const backdrop = (e: MonsterElement) => `radial-gradient(circle at 50% 40%, ${ELEMENTS[e].hi} 0 35%, ${ELEMENTS[e].bg} 75%)`

// stages: Namen; \u00AD ist ein weiches Trennzeichen, damit lange Namen in schmalen Feldern sauber umbrechen.
// levels: ab welchem Level die nächste Stufe kommt, also immer eine Zahl weniger als Stufen.
// secret: geheime Reihe, erst nach der Freischaltung sichtbar (src/secret.ts).
// egg: schlüpft aus einem Ei, erst nach dem Ausbrüten sichtbar (src/eggs.ts).
// second: Zweitelement, das die Reihe mit der Endstufe dazubekommt (Bonus dann für beide).
export type Monster = {
  id: string
  element: MonsterElement
  second?: Element
  stages: string[]
  files: string[]
  levels: number[]
  move: string
  secret?: true
  egg?: true
}

const monster = (id: string, element: MonsterElement, move: string, names: string[], slugs: string[], levels = [10, 25]): Monster => ({
  id,
  element,
  move,
  stages: names,
  files: slugs.map((s, i) => `/monster/${id}-${i + 1}-${s}.webp`),
  levels,
})

const secret = (...args: Parameters<typeof monster>): Monster => ({ ...monster(...args), secret: true })
const egg = (...args: Parameters<typeof monster>): Monster => ({ ...monster(...args), egg: true })

export const MONSTERS: Monster[] = [
  monster('2', 'wasser', 'Gezeitenstoß', ['Plitsch', 'Platschkoi', 'Tsunadra'], ['plitsch', 'platschkoi', 'tsunadra']),
  monster('4', 'wasser', 'Perlschaum-Wirbel', ['Schaumi', 'Blubbro', 'Spumagon'], ['schaumi', 'blubbro', 'spumagon']),
  monster('11', 'wasser', 'Rohrfrei-Strudel', ['Aali', 'Siphonix'], ['aali', 'siphonix'], [18]),
  monster('5', 'feuer', 'Glut-Schrubb', ['Funki', 'Glutfuchs', 'Infernyx'], ['funki', 'glutfuchs', 'infernyx']),
  monster('9', 'feuer', 'Brutzel-Blitz', ['Kokeli', 'Salamandor'], ['kokeli', 'salamandor'], [18]),
  monster('6', 'natur', 'Moos-Sammler', ['Krümel', 'Kompost\u00ADkröte', 'Gaiamoos'], ['kruemel', 'kompostkroete', 'gaiamoos']),
  monster('10', 'natur', 'Gießkannen-Segen', ['Samsi', 'Sprössli', 'Blattwart', 'Arborius'], ['samsi', 'sproessli', 'blattwart', 'arborius'], [10, 20, 28]),
  monster('3', 'luft', 'Taifun-Sog', ['Brisi', 'Wirbel\u00ADwusel', 'Taifunox'], ['brisi', 'wirbelwusel', 'taifunox']),
  monster('7', 'luft', 'Kuschel-Zyklon', ['Flausch', 'Woll\u00ADwächter', 'Kaschmira'], ['flausch', 'wollwaechter', 'kaschmira']),
  { ...monster('12', 'luft', 'Frischluft-Flattern', ['Raupsi', 'Kokonella', 'Papillora'], ['raupsi', 'kokonella', 'papillora']), second: 'natur' },
  monster('1', 'licht', 'Mondglanz-Pfote', ['Miezo', 'Katzelot', 'Sphinxar'], ['miezo', 'katzelot', 'sphinxar']),
  monster('8', 'licht', 'Prisma-Ordnung', ['Glitzi', 'Prismabot', 'Kristallos'], ['glitzi', 'prismabot', 'kristallos']),
  secret('13', 'wasser', 'Sternenflut', ['Tassi', 'Nebelwal', 'Leviara'], ['tassi', 'nebelwal', 'leviara']),
  secret('15', 'feuer', 'Aschenwiedergeburt', ['Dochti', 'Kerzen\u00ADfalke', 'Phönixa'], ['dochti', 'kerzenfalke', 'phoenixa']),
  secret('17', 'natur', 'Waldlied', ['Kitzli', 'Farnhirsch', 'Silvarion'], ['kitzli', 'farnhirsch', 'silvarion']),
  secret('16', 'luft', 'Rückenwind-Sturzflug', ['Pusti', 'Segel\u00ADhörnchen', 'Zephyrion'], ['pusti', 'segelhoernchen', 'zephyrion']),
  secret('14', 'licht', 'Sternbild-Blick', ['Huhu', 'Leucht\u00ADeule', 'Astralux'], ['huhu', 'leuchteule', 'astralux']),
  secret('18', 'ohne', 'Heinzel-Heimlichkeit', ['Wichti', 'Heinzel', 'Domovar'], ['wichti', 'heinzel', 'domovar']),
  { ...egg('19', 'wasser', 'Saugschwall', ['Porli', 'Riffling', 'Korall\u00ADgard'], ['porli', 'riffling', 'korallgard']), second: 'natur' },
  egg('20', 'wasser', 'Zangengriff', ['Knacki', 'Scheren\u00ADritter', 'Abyssor'], ['knacki', 'scherenritter', 'abyssor']),
  egg('21', 'feuer', 'Sonnenhals', ['Tupfi', 'Steppen\u00ADhals', 'Serengo'], ['tupfi', 'steppenhals', 'serengo']),
  egg('24', 'natur', 'Taunetz', ['Tauli', 'Moos\u00ADweber', 'Florachne'], ['tauli', 'moosweber', 'florachne']),
  egg('23', 'luft', 'Looping-Böe', ['Faltli', 'Propello', 'Strato\u00ADnaut'], ['faltli', 'propello', 'stratonaut']),
  { ...egg('22', 'licht', 'Volldampf-Signal', ['Bimmli', 'Signalok', 'Aurorail'], ['bimmli', 'signalok', 'aurorail']), second: 'feuer' },
  egg('25', 'ohne', 'Bollwerk', ['Kiesli', 'Ziegel\u00ADbert', 'Zitadell'], ['kiesli', 'ziegelbert', 'zitadell']),
  // Event-Eier: liegen zum Event im Nest (EVENT_EGGS in eggs.ts).
  { ...egg('26', 'licht', 'Sichelschimmer', ['Mondi', 'Sichel\u00ADflatter', 'Noctiluna'], ['mondi', 'sichelflatter', 'noctiluna']), second: 'luft' },
  { ...egg('27', 'natur', 'Nadelfunkeln', ['Zapfi', 'Nadelpelz', 'Lichter\u00ADborst'], ['zapfi', 'nadelpelz', 'lichterborst']), second: 'feuer' },
  { ...egg('28', 'feuer', 'Glücksfeuer', ['Zündi', 'Lampion\u00ADlong', 'Wolken\u00ADkaiser'], ['zuendi', 'lampionlong', 'wolkenkaiser']), second: 'luft' },
  // Radieschen-Bund: wird mit jeder Stufe um eins größer.
  { ...egg('38', 'natur', 'Dreierbund', ['Rico', 'Rico & Ronny', 'Rico, Ronny & Rene'], ['rico', 'rico-ronny', 'rico-ronny-rene']), second: 'licht' },
  egg('39', 'licht', 'Mittsommerglanz', ['Knospi', 'Sonnen\u00ADgucker', 'Solstizia'], ['knospi', 'sonnengucker', 'solstizia']),
  egg('40', 'luft', 'Laubsturm', ['Krächzi', 'Laubrabe', 'Corvento'], ['kraechzi', 'laubrabe', 'corvento']),
  { ...egg('41', 'feuer', 'Flammenherz', ['Schteffi & Schanti', 'Schteffen & Schantal', 'Herr & Frau Schwan'], ['schteffi-schanti', 'schteffen-schantal', 'herr-frau-schwan']), second: 'licht' },
  egg('42', 'feuer', 'Glücksfeger', ['Rußli', 'Kehrdachs', 'Schlot\u00ADmeister'], ['russli', 'kehrdachs', 'schlotmeister']),
  { ...egg('43', 'licht', 'Lichtschutz', ['Cremi', 'Lotti Lotion', 'Sonnen\u00ADschild'], ['cremi', 'lotti-lotion', 'sonnenschild']), second: 'wasser' },
  egg('44', 'feuer', 'Dampfpfiff', ['Kessi', 'Pfeif\u00ADschnecke', 'Vaporella'], ['kessi', 'pfeifschnecke', 'vaporella']),
  // Gebiets-Eier: Super-Beute einer Expedition in diesem Gebiet (AREAS in expeditions.ts).
  egg('29', 'natur', 'Tarnzungen-Schnapp', ['Schillo', 'Ranken\u00ADzunge', 'Chroma\u00ADleon'], ['schillo', 'rankenzunge', 'chromaleon']),
  egg('30', 'luft', 'Klammer-Böe', ['Kliffi', 'Klammer\u00ADschwinge', 'Albatrosso'], ['kliffi', 'klammerschwinge', 'albatrosso']),
  egg('31', 'licht', 'Gipfelglanz', ['Hörni', 'Gipfelbock', 'Lumibex'], ['hoerni', 'gipfelbock', 'lumibex']),
  { ...egg('32', 'luft', 'Fata-Morgana-Sprung', ['Hopsi', 'Dünen\u00ADhüpfer', 'Mirago'], ['hopsi', 'duenenhuepfer', 'mirago']), second: 'licht' },
  egg('33', 'ohne', 'Tunnelgräber', ['Buddel', 'Keller\u00ADwühler', 'Kata\u00ADkombo'], ['buddel', 'kellerwuehler', 'katakombo']),
  egg('34', 'wasser', 'Schneeball-Rutsch', ['Pingi', 'Eis\u00ADrutscher', 'Glacius'], ['pingi', 'eisrutscher', 'glacius']),
  egg('35', 'natur', 'Pollenwirbel', ['Hummli', 'Pollen\u00ADbrummer', 'Nektaria'], ['hummli', 'pollenbrummer', 'nektaria']),
  egg('36', 'wasser', 'Planschfontäne', ['Ringli', 'Plansch\u00ADingo', 'Flamin\u00ADgrande'], ['ringli', 'planschingo', 'flamingrande']),
  egg('37', 'feuer', 'Glut-Umarmung', ['Teddi', 'Kaminbär', 'Urso\u00ADflamm'], ['teddi', 'kaminbaer', 'ursoflamm']),
]

export const monsterById = (id: string) => MONSTERS.find((m) => m.id === id)!

export const EFFORT_XP: Record<Effort, number> = { K: 10, M: 25, G: 50 }
// In der App heißt der Aufwand S/M/L, in der Datenbank K/M/G.
export const EFFORT_LABEL: Record<Effort, string> = { K: 'S', M: 'M', G: 'L' }
export const ELEMENT_BONUS = 1.25
// Während eines Events: Aufgaben des Event-Elements bringen zusätzlich so viel mehr (siehe events.ts).
export const EVENT_BONUS = 1.5
// Team-Bonus im Event: Jede Aufgabe des Event-Elements gibt außerdem allen freigeschalteten Monstern dieses Elements so viele XP.
export const TEAM_BONUS = 5

// Ständige Aufgaben: ohne Fälligkeit, Aufwand S, jede Person hakt sie einmal pro Tag ab.
export type Standing = { id: string; name: string; short: string; element: Element }
export const STANDING: Standing[] = [
  { id: 'kochen', name: 'Kochen', short: 'Kochen', element: 'feuer' },
  { id: 'einkaufen', name: 'Einkaufen', short: 'Einkaufen', element: 'licht' },
  { id: 'waesche', name: 'Wäsche machen', short: 'Wäsche', element: 'luft' },
  { id: 'spuelmaschine', name: 'Spülmaschine ausräumen', short: 'Spüler', element: 'wasser' },
  { id: 'garten', name: 'Garten / Straße pflegen', short: 'Garten', element: 'natur' },
]
export const STANDING_EFFORT: Effort = 'K'
// Einmalige Aufgaben: kein Element, also auch kein Bonus. Monster ohne Element bekommen dafür mehr.
export const ONEOFF_XP = 20
export const ONEOFF_XP_OHNE = 30
// Von Level n auf n+1 braucht ein Monster LEVEL_BASE + LEVEL_STEP × n XP.
export const LEVEL_BASE = 130
export const LEVEL_STEP = 4
export const MAX_LEVEL = 30

export function xpFor(effort: Effort, taskElement: Element, monsterElements: MonsterElement[], eventElement: Element | null = null) {
  return Math.round(EFFORT_XP[effort] * (monsterElements.includes(taskElement) ? ELEMENT_BONUS : 1) * (taskElement === eventElement ? EVENT_BONUS : 1))
}

// Was abgehakt wird: Aufwand und Element, oder null bei einer einmaligen Aufgabe.
export type Work = { effort: Effort; element: Element } | null
export const xpOf = (work: Work, monsterElements: MonsterElement[], eventElement: Element | null = null) =>
  work ? xpFor(work.effort, work.element, monsterElements, eventElement) : monsterElements.includes('ohne') ? ONEOFF_XP_OHNE : ONEOFF_XP

// Gesamt-XP, die man für ein Level braucht: Summe von 130 + 4 × n für n = 1 … level-1.
export const xpForLevel = (level: number) => (level - 1) * LEVEL_BASE + (LEVEL_STEP * level * (level - 1)) / 2

export function levelFor(xp: number) {
  let level = 1
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) level++
  return level
}

export const stageFor = (m: Monster, level: number) => m.levels.filter((at) => level >= at).length

// Elemente, für die ein Monster bei diesen XP den Bonus bekommt: das Zweitelement erst ab der Endstufe.
export const elementsOf = (m: Monster, xp: number): MonsterElement[] =>
  m.second && stageFor(m, levelFor(xp)) === m.levels.length ? [m.element, m.second] : [m.element]

// Monster, die für work den Team-Bonus bekommen: alle aus monsters mit dem Event-Element, das Zweitelement ab der Endstufe.
export const teamFor = (work: Work, eventElement: Element | null, monsters: Monster[], monsterXp: Record<string, number>) =>
  work && work.element === eventElement ? monsters.filter((m) => elementsOf(m, monsterXp[m.id] ?? 0).includes(work.element)) : []

// Kalendertag (lokal) als Zahl, damit Tagesdifferenzen nicht an Sommerzeit scheitern.
const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)

export const sameDay = (a: Date, b: Date) => dayNumber(a) === dayNumber(b)

// Tage bis zur nächsten Fälligkeit, gezählt ab der letzten Erledigung. Nie erledigt = erste Fälligkeit (YYYY-MM-DD).
export function daysUntilDue(lastDone: Date | null, intervalDays: number, now: Date, firstDue: string) {
  if (!lastDone) {
    const [y, m, d] = firstDue.split('-').map(Number)
    return dayNumber(new Date(y, m - 1, d)) - dayNumber(now)
  }
  return dayNumber(lastDone) + intervalDays - dayNumber(now)
}

// Kalendertag als YYYY-MM-DD (lokale Zeit).
export const dayString = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Montag der aktuellen Woche als YYYY-MM-DD (lokale Zeit).
export function weekStart(now: Date) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Erste Fälligkeit einer neuen Aufgabe (YYYY-MM-DD): nach dem halben Intervall, abgerundet, bei 1 oder 2 Tagen heute.
export function firstDue(intervalDays: number, now: Date) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (intervalDays <= 2 ? 0 : Math.floor(intervalDays / 2)))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Einstellbare Intervalle in Tagen. − und + springen zur nächsten Stufe.
const INTERVAL_STEPS = [1, 2, 3, 7, 14, 30, 60, 90, 180, 365]

export const nextInterval = (days: number, dir: 1 | -1) =>
  (dir > 0 ? INTERVAL_STEPS.find((s) => s > days) : INTERVAL_STEPS.findLast((s) => s < days)) ?? days

export function intervalLabel(days: number) {
  if (days === 1) return 'täglich'
  if (days === 7) return 'jede Woche'
  if (days % 7 === 0) return `alle ${days / 7} Wochen`
  return `alle ${days} Tage`
}

export function dueLabel(days: number) {
  if (days < -1) return `${-days} Tage drüber`
  if (days === -1) return 'seit gestern'
  if (days === 0) return 'heute'
  if (days === 1) return 'morgen'
  return `in ${days} Tagen`
}

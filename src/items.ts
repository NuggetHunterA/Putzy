// Items: 58 Gegenstände in drei Plätzen, gefunden in Truhen, bei Expeditionen und als Boss-Trophäen.
// Items gehören beiden gemeinsam, jedes steckt höchstens an einem Monster. Doppelte geben in der Werkstatt Sterne.
// Konzept: Plan „Items und Kampf 2.0“.
import type { SetId, Stat, Stats } from './combat'
import { chance } from './eggs'
import type { Fruit } from './expeditions'
import type { Person } from './game'

export type Slot = 'werkzeug' | 'hut' | 'anhaenger'
export type Rarity = 'gew' | 'sel' | 'epi' | 'leg'
// Einzigartige Wirkung der Boss-Trophäen, im Kampf ausgewertet (src/combat.ts).
export type Effect = 'fettkrone' | 'duftflakon' | 'klebeloeffel' | 'pfuetzenstiefel' | 'grillzange' | 'schlierenspiegel' | 'summkappe' | 'schleimkugel' | 'funkenwolle' | 'konfettikanone'

export type Item = { id: string; name: string; slot: Slot; rarity: Rarity; stats: Partial<Stats>; set?: SetId; effect?: Effect; boss?: string; text?: string }

export const SLOTS: Slot[] = ['werkzeug', 'hut', 'anhaenger']
export const SLOT_NAME: Record<Slot, string> = { werkzeug: 'Werkzeug', hut: 'Hut', anhaenger: 'Anhänger' }
export const RARITY: Record<Rarity, { name: string; color: string }> = {
  gew: { name: 'Gewöhnlich', color: '#B9BED3' },
  sel: { name: 'Selten', color: '#3EC1F3' },
  epi: { name: 'Episch', color: '#9B7BFF' },
  leg: { name: 'Legendär', color: '#FFC21A' },
}
export const STAT_NAME: Record<Stat, string> = { lp: 'LP', atk: 'Angriff', def: 'Abwehr', spd: 'Tempo', crit: 'Krit' }

// Eine Einheit je Wert (halb so stark wie zuerst geplant, siehe Balancing im Plan). Selten 2 Werte × 1,25,
// episch 2 × 1,75, legendär 3 × 2. Gerundet auf ganze Zahlen.
const UNIT: Stats = { lp: 10, atk: 2, def: 1.5, spd: 1.5, crit: 2 }
const MULT: Record<Rarity, number> = { gew: 1, sel: 1.25, epi: 1.75, leg: 2 }
const statsOf = (rarity: Rarity, stats: Stat[]): Partial<Stats> => Object.fromEntries(stats.map((s) => [s, Math.round(UNIT[s] * MULT[rarity])]))

const item = (id: string, name: string, slot: Slot, rarity: Rarity, stats: Stat[], more: Partial<Item> = {}): Item => ({ id, name, slot, rarity, stats: statsOf(rarity, stats), ...more })

export const SETS: Record<SetId, { name: string; style: string; two: string; three: string; stat: Stat }> = {
  seifenblasen: { name: 'Seifenblasen', style: 'Schutz', two: 'Kampfstart: Schild über 10 % LP', three: 'Attacken heilen das Team zusätzlich um 5 %', stat: 'lp' },
  grillmeister: { name: 'Grillmeister', style: 'Feuer-Schaden', two: 'Treffer setzen zu 20 % Brand', three: 'Brand macht doppelten Schaden', stat: 'atk' },
  kompost: { name: 'Kompost', style: 'Gift', two: 'Treffer vergiften zu 20 %', three: 'Vergiftete Gegner machen 15 % weniger Schaden', stat: 'def' },
  wirbelwind: { name: 'Wirbelwind', style: 'Tempo', two: '+15 % Tempo', three: 'Jeder 3. Angriff trifft zweimal', stat: 'spd' },
  polierglanz: { name: 'Polierglanz', style: 'Krit', two: '+10 % Krit', three: 'Krits blenden das Ziel', stat: 'crit' },
  grossputz: { name: 'Großputz', style: 'Tank', two: '+15 % LP und Abwehr', three: 'Zieht Angriffe auf sich, auch hinten', stat: 'def' },
  staubsauger: { name: 'Staubsauger', style: 'Lebensraub', two: '8 % Lebensraub', three: 'Fällt ein Gegner, heilt der Träger 15 %', stat: 'lp' },
  glueckspilz: { name: 'Glückspilz', style: 'Beute', two: '+10 % Chance auf ein Extra-Item nach Siegen', three: 'Einmal pro Kampf: Ein tödlicher Treffer lässt 1 LP übrig', stat: 'crit' },
}
export const SET_ORDER = Object.keys(SETS) as SetId[]

// Set-Teile: Platz-Wert und Set-Wert; ist beides gleich, nimmt der Platz seinen Ersatz.
const MAIN: Record<Slot, Stat> = { werkzeug: 'atk', hut: 'def', anhaenger: 'lp' }
const SPARE: Record<Slot, Stat> = { werkzeug: 'crit', hut: 'lp', anhaenger: 'spd' }
const part = (id: string, name: string, slot: Slot, set: SetId) => item(id, name, slot, 'epi', [MAIN[slot], SETS[set].stat === MAIN[slot] ? SPARE[slot] : SETS[set].stat], { set })
// Trophäen: drei Werte je Platz.
const TROPHY: Record<Slot, Stat[]> = { werkzeug: ['atk', 'crit', 'spd'], hut: ['lp', 'def', 'spd'], anhaenger: ['lp', 'atk', 'crit'] }
const trophy = (id: string, name: string, slot: Slot, effect: Effect, boss: string, text: string) => item(id, name, slot, 'leg', TROPHY[slot], { effect, boss, text })

export const ITEMS: Item[] = [
  item('schrubber-schwert', 'Schrubber-Schwert', 'werkzeug', 'gew', ['atk']),
  item('zahnbuersten-dolch', 'Zahnbürsten-Dolch', 'werkzeug', 'gew', ['crit']),
  item('kochloeffel-keule', 'Kochlöffel-Keule', 'werkzeug', 'gew', ['atk']),
  item('fensterabzieher', 'Fensterabzieher', 'werkzeug', 'gew', ['spd']),
  item('duschhaube', 'Duschhaube', 'hut', 'gew', ['lp']),
  item('zeitungshut', 'Zeitungshut', 'hut', 'gew', ['spd']),
  item('spuelschwamm-kappe', 'Spülschwamm-Kappe', 'hut', 'gew', ['def']),
  item('kochtopf-helm', 'Kochtopf-Helm', 'hut', 'gew', ['def']),
  item('zitronen-amulett', 'Zitronen-Amulett', 'anhaenger', 'gew', ['crit']),
  item('korken-kette', 'Korken-Kette', 'anhaenger', 'gew', ['lp']),
  item('knopf-talisman', 'Knopf-Talisman', 'anhaenger', 'gew', ['def']),
  item('badeente', 'Badeente', 'anhaenger', 'gew', ['spd']),
  item('klobuersten-zepter', 'Klobürsten-Zepter', 'werkzeug', 'sel', ['atk', 'crit']),
  item('teppichklopfer', 'Teppichklopfer', 'werkzeug', 'sel', ['atk', 'def']),
  item('spruehflaschen-blaster', 'Sprühflaschen-Blaster', 'werkzeug', 'sel', ['atk', 'spd']),
  item('nudelholz', 'Nudelholz', 'werkzeug', 'sel', ['atk', 'lp']),
  item('handtuch-turban', 'Handtuch-Turban', 'hut', 'sel', ['lp', 'def']),
  item('waeschekorb-helm', 'Wäschekorb-Helm', 'hut', 'sel', ['def', 'atk']),
  item('lockenwickler-haube', 'Lockenwickler-Haube', 'hut', 'sel', ['spd', 'crit']),
  item('gummihandschuh-muetze', 'Gummihandschuh-Mütze', 'hut', 'sel', ['lp', 'spd']),
  item('duftbaeumchen', 'Duftbäumchen', 'anhaenger', 'sel', ['spd', 'crit']),
  item('schluesselbund', 'Schlüsselbund', 'anhaenger', 'sel', ['def', 'lp']),
  item('glueckssocke', 'Glückssocke', 'anhaenger', 'sel', ['crit', 'lp']),
  item('glasmurmel', 'Glasmurmel', 'anhaenger', 'sel', ['atk', 'spd']),
  part('blasenstab', 'Blasenstab', 'werkzeug', 'seifenblasen'),
  part('seifenblasen-hut', 'Seifenblasen-Hut', 'hut', 'seifenblasen'),
  part('schaumperle', 'Schaumperle', 'anhaenger', 'seifenblasen'),
  part('glut-pfannenwender', 'Glut-Pfannenwender', 'werkzeug', 'grillmeister'),
  part('flammen-kochmuetze', 'Flammen-Kochmütze', 'hut', 'grillmeister'),
  part('glutkohle', 'Glutkohle', 'anhaenger', 'grillmeister'),
  part('kompost-harke', 'Kompost-Harke', 'werkzeug', 'kompost'),
  part('blaetterhut', 'Blätterhut', 'hut', 'kompost'),
  part('regenwurm-im-glas', 'Regenwurm im Glas', 'anhaenger', 'kompost'),
  part('turbo-staubwedel', 'Turbo-Staubwedel', 'werkzeug', 'wirbelwind'),
  part('propellermuetze', 'Propellermütze', 'hut', 'wirbelwind'),
  part('windrad', 'Windrad', 'anhaenger', 'wirbelwind'),
  part('polier-rapier', 'Polier-Rapier', 'werkzeug', 'polierglanz'),
  part('spiegelhelm', 'Spiegelhelm', 'hut', 'polierglanz'),
  part('glitzerstern', 'Glitzerstern', 'anhaenger', 'polierglanz'),
  part('wischmopp-hammer', 'Wischmopp-Hammer', 'werkzeug', 'grossputz'),
  part('eimerhelm', 'Eimerhelm', 'hut', 'grossputz'),
  part('putzplan-medaille', 'Putzplan-Medaille', 'anhaenger', 'grossputz'),
  part('saugrohr-lanze', 'Saugrohr-Lanze', 'werkzeug', 'staubsauger'),
  part('staubsauger-haube', 'Staubsauger-Haube', 'hut', 'staubsauger'),
  part('staubbeutel', 'Staubbeutel', 'anhaenger', 'staubsauger'),
  part('kleeblatt-kehrschaufel', 'Kleeblatt-Kehrschaufel', 'werkzeug', 'glueckspilz'),
  part('fliegenpilz-muetze', 'Fliegenpilz-Mütze', 'hut', 'glueckspilz'),
  part('kleeblatt-im-glas', 'Kleeblatt im Glas', 'anhaenger', 'glueckspilz'),
  trophy('fettkrone', 'Fettkrone', 'hut', 'fettkrone', 'fettfuerst', 'Kampfstart: Alle Gegner brennen'),
  trophy('duftflakon', 'Duftflakon', 'anhaenger', 'duftflakon', 'muffelmief', 'Gegner starten verlangsamt'),
  trophy('klebeloeffel', 'Klebelöffel', 'werkzeug', 'klebeloeffel', 'reiskleber', 'Treffer halten das Ziel zu 15 % fest, es verliert seinen nächsten Zug'),
  trophy('pfuetzenstiefel-anhaenger', 'Pfützenstiefel-Anhänger', 'anhaenger', 'pfuetzenstiefel', 'pfuetzengroll', 'Heilt bei jedem 3. Zug 6 % LP'),
  trophy('grillzange', 'Grillzange', 'werkzeug', 'grillzange', 'grillgrausel', 'Gegen brennende Ziele +25 % Krit'),
  trophy('schlierenspiegel', 'Schlierenspiegel', 'hut', 'schlierenspiegel', 'schlierenschreck', 'Die ersten 2 Angriffe gegen den Träger verfehlen'),
  trophy('summ-kappe', 'Summ-Kappe', 'hut', 'summkappe', 'schwirrschwarm', 'Startet mit voller Zugleiste'),
  trophy('schleimkugel', 'Schleimkugel', 'anhaenger', 'schleimkugel', 'schleimgeist', 'Einmal pro Kampf: Steht mit 30 % LP wieder auf'),
  trophy('funkenwolle', 'Funkenwolle', 'anhaenger', 'funkenwolle', 'knisterknaeuel', 'Angreifer erleiden 15 % ihres Schadens'),
  trophy('konfettikanone', 'Konfettikanone', 'werkzeug', 'konfettikanone', 'konfettikrake', 'Die Attacke trifft alle Gegner'),
]
export const itemById = (id: string) => ITEMS.find((i) => i.id === id)!
export const itemImg = (i: Item) => `/items/${i.id}.webp`
export const trophyOf = (bossSlug: string) => ITEMS.find((i) => i.boss === bossSlug)!

// Sterne aus der Werkstatt: je Stern +10 % auf die Werte, höchstens 3.
export const MAX_STARS = 3
export const starred = (i: Item, stars: number): Partial<Stats> => Object.fromEntries(Object.entries(i.stats).map(([k, v]) => [k, v * (1 + 0.1 * stars)]))
// Ganze Zahl oder eine Nachkommastelle, mit Komma.
export const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('de-DE')

// Truhen und andere Funde (Tabelle chests). items stehen beim Anlegen fest. ref macht jeden Fund einmalig:
// turm:…, arena:<Kampf>, boss:<Kampf>, aufgabe:…, start:<Person>, plus :wh für Wiederholungen.
export type ChestKind = 'klein' | 'gross' | 'waechter' | 'trophaee'
export type Chest = { id: string; ref: string; kind: ChestKind; items: string[]; person: Person; got_at: string; opened_at: string | null }
export const CHESTS: Record<Exclude<ChestKind, 'trophaee'>, { name: string; count: number; odds: [number, number, number] }> = {
  klein: { name: 'Kleine Truhe', count: 1, odds: [0.68, 0.27, 0.05] },
  gross: { name: 'Große Truhe', count: 2, odds: [0.4, 0.45, 0.15] },
  waechter: { name: 'Wächter-Truhe', count: 2, odds: [0, 0.5, 0.5] },
}
export const chestImg = (kind: ChestKind, open: boolean) => `/items/truhe-${kind === 'trophaee' ? 'waechter' : kind}-${open ? 'offen' : 'zu'}.webp`
// Glücksschutz: Nach so vielen Truhen ohne episches Item ist das nächste sicher episch.
export const PITY = 15

// Werkstatt: ein Duplikat wird zum Stern oder zerlegt (Tabelle crafts).
export type Craft = { id: string; item: string; kind: 'stern' | 'zerlegt'; person: Person; at: string }
export const SCRAP: Record<Rarity, Fruit> = { gew: 'beere', sel: 'pflaume', epi: 'apfel', leg: 'gold' }

// Ausrüstung (Tabelle gear): welches Item in welchem Platz welches Monsters steckt.
export type Gear = { monster: string; slot: Slot; item: string }

// Bestand: gefundene Exemplare je Item minus verbrauchte, und Sterne. extra: Funde aus Expeditionen.
export function inventory(chests: Chest[], crafts: Craft[], extra: string[] = []) {
  const found: Record<string, number> = {}
  for (const id of [...chests.flatMap((c) => c.items), ...extra]) found[id] = (found[id] ?? 0) + 1
  const stars: Record<string, number> = {}
  const copies = { ...found }
  for (const c of crafts) {
    copies[c.item] = (copies[c.item] ?? 0) - 1
    if (c.kind === 'stern') stars[c.item] = (stars[c.item] ?? 0) + 1
  }
  return { found, copies, stars }
}
export type Inventory = ReturnType<typeof inventory>
export const owned = (inv: Inventory, id: string) => (inv.copies[id] ?? 0) > 0
// Ein Duplikat lässt sich verschmelzen, solange Sterne fehlen, danach zerlegen.
export const canStar = (inv: Inventory, id: string) => (inv.copies[id] ?? 0) >= 2 && (inv.stars[id] ?? 0) < MAX_STARS
export const canScrap = (inv: Inventory, id: string) => (inv.copies[id] ?? 0) >= 2 && (inv.stars[id] ?? 0) >= MAX_STARS
// Früchte aus zerlegten Items, für den Fruchtkorb.
export const scrapFruits = (crafts: Craft[]) => crafts.filter((c) => c.kind === 'zerlegt').map((c) => SCRAP[itemById(c.item).rarity])

// Truhe würfeln: je Item erst die Seltenheit, dann das Item. Episch ist zu 50 % ein Set-Teil, das noch fehlt.
// Glücksschutz: nach PITY Truhen ohne episches Item ist das erste Item episch. Fest aus key, damit beide Handys dasselbe würfeln.
export function rollChest(key: string, kind: Exclude<ChestKind, 'trophaee'>, chests: Chest[], have: Record<string, number>) {
  const c = CHESTS[kind]
  const pity = dry(chests) >= PITY
  return Array.from({ length: c.count }, (_, i) => {
    const r = chance(`${key}:${i}:seltenheit`)
    const rarity: Rarity = (pity && i === 0) || r >= c.odds[0] + c.odds[1] ? 'epi' : r >= c.odds[0] ? 'sel' : 'gew'
    return pickItem(`${key}:${i}`, rarity, have)
  })
}

// Truhen seit dem letzten epischen Item.
export function dry(chests: Chest[]) {
  let n = 0
  for (const c of [...chests].sort((a, b) => a.got_at.localeCompare(b.got_at))) {
    if (c.kind === 'trophaee') continue
    n = c.items.some((id) => itemById(id).rarity === 'epi') ? 0 : n + 1
  }
  return n
}

export function pickItem(key: string, rarity: Rarity, have: Record<string, number>) {
  const pool = ITEMS.filter((i) => i.rarity === rarity)
  const missing = pool.filter((i) => !have[i.id])
  const from = rarity === 'epi' && missing.length && chance(`${key}:fehlt`) < 0.5 ? missing : pool
  return from[Math.floor(chance(`${key}:item`) * from.length)].id
}

// Ein Set-Teil, das noch fehlt (Wächter-Wiederholung), sonst ein beliebiges.
export const missingPart = (key: string, have: Record<string, number>) => {
  const missing = ITEMS.filter((i) => i.rarity === 'epi' && !have[i.id])
  const from = missing.length ? missing : ITEMS.filter((i) => i.rarity === 'epi')
  return from[Math.floor(chance(`${key}:teil`) * from.length)].id
}

// Expeditionen: eigener Wurf je Stufe, Super-Beute bringt zusätzlich ein sicheres Item (Seltenheit wie in der großen Truhe).
export const EXPEDITION_ITEM: Record<1 | 2 | 3, number> = { 1: 0.15, 2: 0.25, 3: 0.4 }
const rarity = (key: string, odds: [number, number, number]): Rarity => {
  const r = chance(key)
  return r >= odds[0] + odds[1] ? 'epi' : r >= odds[0] ? 'sel' : 'gew'
}
export function rollExpeditionItems(id: string, tier: 1 | 2 | 3, isSuper: boolean, have: Record<string, number>) {
  const out: string[] = []
  if (chance(`${id}:item`) < EXPEDITION_ITEM[tier]) out.push(pickItem(`${id}:item`, rarity(`${id}:item:seltenheit`, CHESTS.klein.odds), have))
  if (isSuper) out.push(pickItem(`${id}:super-item`, rarity(`${id}:super-item:seltenheit`, CHESTS.gross.odds), have))
  return out
}

// Beute eines Siegs: Truhe würfeln; Glückspilz-2 im Team gibt mit 10 % ein Extra-Item (Seltenheit wie in der kleinen Truhe).
export function winChest(key: string, kind: Exclude<ChestKind, 'trophaee'>, chests: Chest[], have: Record<string, number>, lucky: boolean) {
  const items = rollChest(key, kind, chests, have)
  if (lucky && chance(`${key}:glueck`) < 0.1) items.push(pickItem(`${key}:glueck`, rarity(`${key}:glueck:seltenheit`, CHESTS.klein.odds), have))
  return items
}

// Kleine Truhe beim Abhaken: S 2 %, M 5 %, L 15 %. Einmal-Aufgaben geben keine.
export const TASK_CHEST = { K: 0.02, M: 0.05, G: 0.15 } as const

// Werte, die ein Monster aus seiner Ausrüstung bekommt, und gezählte Set-Teile und Trophäen-Wirkungen.
export function gearOf(monster: string, gear: Gear[], inv: Inventory) {
  const mine = gear.filter((g) => g.monster === monster && owned(inv, g.item)).map((g) => itemById(g.item))
  const stats: Partial<Stats> = {}
  for (const i of mine) for (const [k, v] of Object.entries(starred(i, inv.stars[i.id] ?? 0)) as [Stat, number][]) stats[k] = (stats[k] ?? 0) + v
  const sets: Partial<Record<SetId, number>> = {}
  for (const i of mine) if (i.set) sets[i.set] = (sets[i.set] ?? 0) + 1
  return { items: mine, stats, sets, effects: mine.flatMap((i) => (i.effect ? [i.effect] : [])) }
}

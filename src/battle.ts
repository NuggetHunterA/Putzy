// Kampf 2.0 für Arena, Bosse und Turm: aus Monstern, Ausrüstung und Gegnern die Kämpfer bauen, Einschätzung vor dem
// Kampf und die gespeicherte Aufstellung (Tabelle battles), aus der beide Handys denselben Ablauf rechnen.
import { fighterOf, uniqueById, type Fighter, type Potion } from './arena'
import type { Boss } from './bosses'
import { addStats, baseStats, fight, type Options, type Row, type Stats, type Unit } from './combat'
import type { Monster } from './game'
import { gearOf, type Gear, type Inventory } from './items'
import { chance } from './eggs'

// Gespeicherter Kämpfer: Werte wie im Kampf plus Level für die Anzeige.
export type BattleUnit = Unit & { level: number }
export type Battle = { id: string; kind: 'arena' | 'boss' | 'turm'; team: BattleUnit[]; foes: BattleUnit[]; options: Options }

export const teamUnit = (m: Monster, monsterXp: Record<string, number>, gear: Gear[], inv: Inventory, row: Row): BattleUnit => {
  const f = fighterOf(m, monsterXp)
  const g = gearOf(m.id, gear, inv)
  return { id: f.id, level: f.level, elements: f.elements, stage: f.stage, row, stats: addStats(baseStats(f.level, f.elements), g.stats), sets: g.sets, effects: g.effects }
}

// Gegner ohne Items. bonus: Item-Werte, die sie mitbekommen (Arena: so viel wie eure Monster im Schnitt tragen).
export const foeUnit = (f: Fighter, bonus: Partial<Stats> = {}, times = 1): BattleUnit => ({
  id: f.id,
  level: f.level,
  elements: f.elements,
  stage: f.stage,
  row: 'vorne',
  stats: addStats(baseStats(f.level, f.elements), bonus, times),
  sets: {},
  ...(uniqueById(f.id) ? { unique: true } : {}),
})

// Durchschnittliche Item-Werte eines Teams (Unterschied zu den Grundwerten).
export function itemShare(team: BattleUnit[]): Partial<Stats> {
  const out: Partial<Stats> = {}
  for (const u of team) {
    const base = baseStats(u.level, u.elements)
    for (const k of Object.keys(base) as (keyof Stats)[]) out[k] = (out[k] ?? 0) + (u.stats[k] - base[k]) / team.length
  }
  return out
}

// Arena: Tränke im neuen Kampf, Gegner wachsen mit euren Items mit. Ab 4 Gegnern sind sie etwas schwächer, sonst wäre
// der neue Kampf mit größeren Teams schwerer als heute (Simulation in balance.sim.test.ts).
export function arenaOptions(potion: Potion | null, master: boolean, foes: number): Options {
  const o: Options = { foeMult: foes > 3 ? 0.93 : 0.97 }
  if (potion === 'schild') o.teamShield = master ? 0.15 : 0.1
  if (potion === 'kraft') o.atkMult = master ? 1.2 : 1.1
  if (potion === 'leben') o.lpMult = master ? 1.2 : 1.1
  if (potion === 'element') {
    o.advantage = 1.4
    if (master) o.theirs = 0.9
  }
  return o
}
export const arenaFoes = (foes: Fighter[], team: BattleUnit[]) => foes.map((f) => foeUnit(f, itemShare(team)))

// Boss: ein echter Gegner mit eigener Attacke. Er wächst zu 85 % mit eurem Level über dem Schnitt vom Dezember 2026 (11,3),
// erledigte Aufgaben senken seine LP (weak: geschwächter Anteil), Tagesform 50 bis 150 % aus der Kampf-id,
// dazu 40 % eurer Item-Werte, dreifach, weil er allein kämpft.
const BOSS = { lp: 7.5, atk: 2.6, weak: 0.7, mood: 0.5, items: 0.4, scale: 0.85, base: 11.33 }
export function bossUnit(boss: Boss, team: BattleUnit[], weak: number, seed: string): BattleUnit {
  const avg = team.reduce((n, u) => n + u.level, 0) / Math.max(1, team.length)
  const level = BOSS.base + BOSS.scale * (avg - BOSS.base)
  const mood = 1 - BOSS.mood + 2 * BOSS.mood * chance(`boss-form:${seed}`)
  const s = baseStats(level, [boss.element])
  const stats = addStats({ ...s, lp: s.lp * BOSS.lp * mood * (1 - weak * BOSS.weak), atk: s.atk * BOSS.atk * mood }, itemShare(team), 3 * BOSS.items)
  return { id: `boss:${boss.slug}`, level: Math.round(level), elements: [boss.element], stage: 2, row: 'vorne', stats, sets: {} }
}

export const runBattle = (b: Battle) => fight(b.id, b.team, b.foes, b.options)

// Einschätzung aus Probekämpfen: Anteil der Siege. foes: fest oder je Probe neu (Boss mit Tagesform).
export function estimate(team: BattleUnit[], foes: BattleUnit[] | ((seed: string) => BattleUnit[]), options: Options, n = 40) {
  if (team.length === 0) return 0
  let wins = 0
  for (let i = 0; i < n; i++) if (fight(`probe:${i}`, team, typeof foes === 'function' ? foes(`probe:${i}`) : foes, options).won) wins++
  return wins / n
}
export const verdictOf = (p: number) => (p >= 0.65 ? ('leicht' as const) : p >= 0.35 ? ('ausgeglichen' as const) : ('schwer' as const))

// Aufstellung vorschlagen: die erste Hälfte (aufgerundet) vorne.
export const defaultRow = (i: number, n: number): Row => (i < Math.ceil(n / 2) ? 'vorne' : 'hinten')

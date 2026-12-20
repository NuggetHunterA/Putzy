// Schmutz-Turm: 50 Etagen mit festen Gegnern, die nicht mitwachsen. Jede Person hat einen Versuch pro Tag, auf die
// nächste Etage oder als Wiederholung auf eine geschaffte. Der Fortschritt gehört euch beiden (Konzept: Plan „Items und Kampf 2.0“).
import type { Fighter } from './arena'
import type { Options } from './combat'
import { chance } from './eggs'
import { MONSTERS, levelFor, type Monster, type MonsterElement, type Person } from './game'

export const FLOORS = 50
// Freischaltung: sobald ein Monster dieses Level hat.
export const TOWER_LEVEL = 10
// Wächter alle 10 Etagen: fünf der Unique-Monster der Spezial-Leiter.
export const GUARDIANS: Record<number, string> = { 10: 'fusselgolem', 20: 'qualmlilie', 30: 'spiegelqualle', 40: 'hydrapilz', 50: 'beutelschlund' }
export const isGuardian = (floor: number) => floor in GUARDIANS
// Elite ab Etage 36: je Etage +4 % Werte.
export const ELITE_FROM = 36
export const foeMultOf = (floor: number) => (floor >= ELITE_FROM ? 1 + 0.04 * (floor - ELITE_FROM + 1) : 1)
// Kampf-Einstellungen einer Etage: Elite bekommt mehr Werte und setzt mit normalen Angriffen Zustände.
export const towerOptions = (floor: number): Options => ({ foeMult: foeMultOf(floor), ...(floor >= ELITE_FROM ? { elite: true } : {}) })

// Truhen beim ersten Sieg einer Etage: steigen mit der Höhe, Wächter geben eine Elite-Truhe obendrauf.
// Wiederholungen geben immer nur eine kleine Truhe.
export const floorChest = (floor: number): 'klein' | 'gross' | 'waechter' => (floor <= 15 ? 'klein' : floor < ELITE_FROM ? 'gross' : 'waechter')
export const firstClearChests = (floor: number) => (isGuardian(floor) ? [floorChest(floor), 'waechter' as const] : [floorChest(floor)])

export type TowerRun = { id: string; person: Person; day: string; floor: number; won: boolean; started_at: string }

const ELS: MonsterElement[] = ['wasser', 'feuer', 'natur', 'luft', 'licht']
// Normale Monster als Gegner (keine geheimen und keine Ei-Monster, damit nichts verraten wird).
const POOL = MONSTERS.filter((m) => !m.secret && !m.egg)

export const floorSize = (floor: number) => (floor <= 15 ? 3 : floor <= 30 ? 4 : 5)
export const floorLevel = (floor: number) => Math.round(3 + 0.5 * floor)

// Gegner einer Etage, fest aus der Etagennummer: zwei Elemente im Wechsel, auf Wächter-Etagen vorne der Wächter.
// known: welche Entwicklungen ihr schon gesehen habt. Gegner zeigen höchstens die höchste gesehene Stufe, damit der
// Turm keine Entwicklung verrät (Stufe 1 ist im Pedia immer sichtbar).
export function floorFoes(floor: number, uniques: { id: string; elements: MonsterElement[] }[], known: (monster: string, stage: number) => boolean = () => false): Fighter[] {
  const level = floorLevel(floor)
  const a = ELS[Math.floor(chance(`turm:${floor}:a`) * 5)]
  const b = ELS[Math.floor(chance(`turm:${floor}:b`) * 5)]
  return Array.from({ length: floorSize(floor) }, (_, i) => {
    const element = i % 2 ? b : a
    if (i === 0 && isGuardian(floor)) {
      const u = uniques.find((x) => x.id === GUARDIANS[floor])!
      return { id: u.id, stage: 0, level, elements: u.elements }
    }
    const options = POOL.filter((m) => m.element === element)
    const m = options[Math.floor(chance(`turm:${floor}:m${i}`) * options.length)]
    let stage = Math.min(m.stages.length - 1, m.levels.filter((at) => level >= at).length)
    while (stage > 0 && !known(m.id, stage)) stage--
    return { id: m.id, stage, level, elements: [element] }
  })
}

// Höchste geschaffte Etage (gemeinsam), 0 ohne Sieg.
export const topFloor = (runs: TowerRun[]) => Math.max(0, ...runs.filter((r) => r.won).map((r) => r.floor))
export const isOpen = (monsters: Monster[], monsterXp: Record<string, number>) => monsters.some((m) => levelFor(monsterXp[m.id] ?? 0) >= TOWER_LEVEL)
export const runToday = (runs: TowerRun[], person: Person, day: string) => runs.find((r) => r.person === person && r.day === day)

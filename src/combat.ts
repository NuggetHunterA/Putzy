// Kampf 2.0: rein rechnerisch und mit festem Zufall, damit Kampf-Bildschirm und Balancing-Simulation dasselbe rechnen.
// Jedes Monster füllt seine Zugleiste mit seinem Tempo. Wer 100 erreicht, handelt. Jede Aktion lädt Energie, bei 100
// kommt die Spezialattacke. Konzept: Plan „Items und Kampf 2.0“.
import { chance } from './eggs'
import { BEATS } from './expeditions'
import type { Element, MonsterElement } from './game'

export type Stat = 'lp' | 'atk' | 'def' | 'spd' | 'crit'
export type Stats = Record<Stat, number>
export type SetId = 'seifenblasen' | 'grillmeister' | 'kompost' | 'wirbelwind' | 'polierglanz' | 'grossputz' | 'staubsauger' | 'glueckspilz'
export type Row = 'vorne' | 'hinten'

// Ein Kämpfer, wie ihn der Kampf braucht: Werte schon mit Items, Set-Teile gezählt.
export type Unit = {
  id: string
  elements: MonsterElement[]
  stage: number
  stats: Stats
  row: Row
  sets: Partial<Record<SetId, number>>
}

// Grundwerte aus dem Level. LP und Angriff wie bisher in der Arena.
export function baseStats(level: number, elements: MonsterElement[]): Stats {
  const s: Stats = { lp: 40 + 6 * level, atk: 8 + 1.5 * level, def: 2 + 0.5 * level, spd: 10 + 0.3 * level, crit: 5 }
  const share = 1 / elements.length
  const PROFILE: Record<MonsterElement, Stat> = { wasser: 'lp', feuer: 'atk', natur: 'def', luft: 'spd', licht: 'crit', ohne: 'lp' }
  for (const e of elements) s[PROFILE[e]] *= 1 + 0.2 * share
  return s
}

export const addStats = (a: Stats, b: Partial<Stats>, times = 1): Stats => {
  const out = { ...a }
  for (const k of Object.keys(b) as Stat[]) out[k] += (b[k] ?? 0) * times
  return out
}

// Element-Faktor wie in der Arena: der günstigste Angriff zählt.
export function factor(from: MonsterElement[], to: MonsterElement[], advantage = 1.25) {
  let best: number | null = null
  for (const a of from)
    for (const d of to) {
      if (a === 'ohne' || d === 'ohne') continue
      const f = BEATS[a as Element] === d ? advantage : BEATS[d as Element] === a ? 0.8 : 1
      best = Math.max(best ?? 0, f)
    }
  return best ?? 1
}

// Einstellungen für einen Kampf: Trank, Gegner-Elite, Boss-Gegner.
// Streuung je Treffer (±).
export let VAR = 0.3
export const setVar = (v: number) => (VAR = v)

export type Options = { advantage?: number; foeMult?: number; teamShield?: number; atkMult?: number; lpMult?: number; theirs?: number; maxActions?: number }

type Live = Unit & {
  side: 0 | 1
  max: number
  hp: number
  gauge: number
  energy: number
  shield: number
  burn: number
  burnDmg: number
  poisonDmg: number
  poison: number
  poisonTurns: number
  slow: number
  blind: boolean
  attacks: number
  saved: boolean
}

export type Event =
  | { kind: 'hit'; from: string; to: string; damage: number; crit: boolean; special: boolean; down: boolean }
  | { kind: 'heal'; to: string; amount: number }
  | { kind: 'status'; to: string; status: 'brand' | 'gift' | 'langsam' | 'blind' | 'schild' }
  | { kind: 'tick'; to: string; damage: number; status: 'brand' | 'gift'; down: boolean }
  | { kind: 'miss'; from: string; to: string }

export function fight(seed: string, team: Unit[], foes: Unit[], o: Options = {}) {
  let n = 0
  const roll = () => chance(`kampf:${seed}:${n++}`)
  const live = (u: Unit, side: 0 | 1): Live => {
    const mult = side === 1 ? (o.foeMult ?? 1) : 1
    const stats = { ...u.stats, lp: u.stats.lp * mult * (side === 0 ? (o.lpMult ?? 1) : 1), atk: u.stats.atk * mult * (side === 0 ? (o.atkMult ?? 1) : 1), def: u.stats.def * mult }
    const max = Math.round(stats.lp)
    const shield = side === 0 ? max * ((o.teamShield ?? 0) + (u.sets.seifenblasen! >= 2 ? 0.1 : 0)) : 0
    return { ...u, stats, side, max, hp: max, gauge: roll() * 50, energy: 0, shield, burn: 0, burnDmg: 0, poisonDmg: 0, poison: 0, poisonTurns: 0, slow: 0, blind: false, attacks: 0, saved: false }
  }
  const all = [...team.map((u) => live(u, 0)), ...foes.map((u) => live(u, 1))]
  const events: Event[] = []
  const alive = (side: 0 | 1) => all.filter((u) => u.side === side && u.hp > 0)
  const set = (u: Live, id: SetId, k: number) => (u.sets[id] ?? 0) >= k

  // Ziel: vorne zuerst, Großputz-3 zieht Angriffe auf sich, sonst das Monster mit den wenigsten LP.
  const target = (side: 0 | 1) => {
    const list = alive(side === 0 ? 1 : 0)
    const taunt = list.filter((u) => set(u, 'grossputz', 3))
    const front = list.filter((u) => u.row === 'vorne')
    const pool = taunt.length ? taunt : front.length ? front : list
    return pool.reduce((a, b) => (b.hp < a.hp ? b : a))
  }

  const damage = (a: Live, t: Live, pct: number, special: boolean, ignoreDef = false) => {
    if (a.blind) {
      a.blind = false
      if (roll() < 0.5) return events.push({ kind: 'miss', from: a.id, to: t.id }), 0
    }
    const crit = roll() * 100 < a.stats.crit
    const adv = a.side === 0 ? (o.advantage ?? 1.25) : 1.25
    let d = a.stats.atk * pct * factor(a.elements, t.elements, adv) * (1 - VAR + 2 * VAR * roll()) * (crit ? 1.5 : 1)
    if (!ignoreDef) d *= 50 / (50 + t.stats.def)
    if (a.row === 'hinten') d *= 0.9
    if (a.side === 1) d *= o.theirs ?? 1
    if (a.poisonTurns > 0 && alive(t.side).some((u) => set(u, 'kompost', 3))) d *= 0.85
    d = Math.max(1, Math.round(d))
    const absorbed = Math.min(t.shield, d)
    t.shield -= absorbed
    t.hp = Math.max(0, t.hp - (d - absorbed))
    if (t.hp === 0 && set(t, 'glueckspilz', 3) && !t.saved) {
      t.saved = true
      t.hp = 1
    }
    events.push({ kind: 'hit', from: a.id, to: t.id, damage: d, crit, special, down: t.hp === 0 })
    if (set(a, 'staubsauger', 2)) heal(a, d * 0.08)
    if (t.hp === 0 && set(a, 'staubsauger', 3)) heal(a, a.max * 0.15)
    if (set(a, 'grillmeister', 2) && roll() < 0.2) burn(a, t)
    if (set(a, 'kompost', 2) && roll() < 0.2) poison(a, t)
    if (crit && set(a, 'polierglanz', 3)) {
      t.blind = true
      events.push({ kind: 'status', to: t.id, status: 'blind' })
    }
    return d
  }
  const heal = (u: Live, amount: number) => {
    const a = Math.round(Math.min(u.max - u.hp, amount))
    if (a <= 0) return
    u.hp += a
    events.push({ kind: 'heal', to: u.id, amount: a })
  }
  // Brand und Gift richten sich nach dem Angriff dessen, der sie setzt, nicht nach den LP des Ziels (sonst wären Bosse zu leicht).
  const burn = (a: Live, t: Live) => ((t.burn = 3), (t.burnDmg = a.stats.atk * 0.4 * (set(a, 'grillmeister', 3) ? 2 : 1)), events.push({ kind: 'status', to: t.id, status: 'brand' }))
  const poison = (a: Live, t: Live) => ((t.poison = Math.min(3, t.poison + 1)), (t.poisonDmg = a.stats.atk * 0.25), (t.poisonTurns = 3), events.push({ kind: 'status', to: t.id, status: 'gift' }))

  const special = (a: Live) => {
    const m = 1 + 0.25 * a.stage
    const t = target(a.side)
    const e = a.elements[0]
    if (e === 'wasser') {
      const ally = alive(a.side).reduce((x, y) => (y.hp / y.max < x.hp / x.max ? y : x))
      heal(ally, ally.max * 0.2 * m)
    } else if (e === 'feuer') {
      damage(a, t, 1.5 * m, true)
      burn(a, t)
    } else if (e === 'natur') {
      damage(a, t, 1.2 * m, true)
      poison(a, t)
    } else if (e === 'luft') {
      damage(a, t, 0.7 * m, true)
      if (t.hp > 0) damage(a, t, 0.7 * m, true)
      t.slow = 2
      events.push({ kind: 'status', to: t.id, status: 'langsam' })
    } else if (e === 'licht') {
      damage(a, t, 1.2 * m, true)
      t.blind = true
      events.push({ kind: 'status', to: t.id, status: 'blind' })
    } else damage(a, t, 1.8 * m, true, true)
    // Zweites Element: dessen Zustand kommt dazu.
    const second = a.elements[1]
    if (second && t.hp > 0) {
      if (second === 'feuer') burn(a, t)
      if (second === 'natur') poison(a, t)
      if (second === 'luft') t.slow = 2
      if (second === 'licht') t.blind = true
    }
    if (set(a, 'seifenblasen', 3)) for (const u of alive(a.side)) heal(u, u.max * 0.05)
  }

  const tick = (u: Live) => {
    const out = (dmg: number, status: 'brand' | 'gift') => {
      const d = Math.max(1, Math.round(dmg))
      u.hp = Math.max(0, u.hp - d)
      events.push({ kind: 'tick', to: u.id, damage: d, status, down: u.hp === 0 })
    }
    if (u.burn > 0) {
      out(u.burnDmg, 'brand')
      u.burn--
    }
    if (u.poisonTurns > 0) {
      out(u.poisonDmg * u.poison, 'gift')
      if (--u.poisonTurns === 0) u.poison = 0
    }
  }

  let actions = 0
  while (alive(0).length && alive(1).length && actions < (o.maxActions ?? 120)) {
    const next = alive(0).concat(alive(1))
    for (const u of next) u.gauge += u.stats.spd * (u.slow > 0 ? 0.7 : 1) * (set(u, 'wirbelwind', 2) ? 1.15 : 1)
    const ready = next.filter((u) => u.gauge >= 100).sort((a, b) => b.gauge - a.gauge)
    for (const a of ready) {
      if (a.hp <= 0 || !alive(a.side === 0 ? 1 : 0).length) continue
      a.gauge -= 100
      actions++
      tick(a)
      if (a.hp <= 0) continue
      if (a.slow > 0) a.slow--
      a.energy += 34
      if (a.energy >= 100) {
        a.energy = 0
        special(a)
      } else {
        a.attacks++
        const t = target(a.side)
        damage(a, t, 1, false)
        if (set(a, 'wirbelwind', 3) && a.attacks % 3 === 0 && t.hp > 0) damage(a, t, 1, false)
      }
    }
  }
  const share = (side: 0 | 1) => all.filter((u) => u.side === side).reduce((s, u) => s + u.hp / u.max, 0) / all.filter((u) => u.side === side).length
  const won = !alive(1).length || (alive(0).length > 0 && share(0) > share(1))
  return { won, events, left: share(0) }
}

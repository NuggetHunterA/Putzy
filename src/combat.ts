// Kampf 2.0: rein rechnerisch und mit festem Zufall, damit Kampf-Bildschirm und Balancing-Simulation dasselbe rechnen.
// Jedes Monster füllt seine Zugleiste mit seinem Tempo. Wer 100 erreicht, handelt. Jede Aktion lädt Energie, bei 100
// kommt die Spezialattacke (nach zwei normalen Angriffen). Konzept: Plan „Items und Kampf 2.0“.
import { chance } from './eggs'
import { BEATS } from './expeditions'
import type { Element, MonsterElement } from './game'
import type { Effect } from './items'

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
  // Wirkungen der Boss-Trophäen (src/items.ts).
  effects?: Effect[]
  // Unique-Monster (Wächter, Spezial-Leiter): eigene Attacke wie Stufe 3, trifft alle mit 60 %.
  unique?: boolean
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

export type Options = { advantage?: number; foeMult?: number; teamShield?: number; atkMult?: number; lpMult?: number; theirs?: number; maxActions?: number; elite?: boolean }

type Live = Unit & {
  key: string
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
  turns: number
  saved: boolean
  revived: boolean
  dodge: number
  stuck: boolean
}

// Kämpfer im Ablauf: a0, a1 … für euer Team, b0, b1 … für die Gegner (Reihenfolge wie übergeben).
export type Status = 'brand' | 'gift' | 'langsam' | 'blind' | 'schild' | 'fest'
export type Event =
  | { kind: 'act'; who: string; special: boolean }
  | { kind: 'ready'; who: string }
  | { kind: 'hit'; from: string; to: string; damage: number; crit: boolean; special: boolean; down: boolean }
  | { kind: 'heal'; to: string; amount: number }
  | { kind: 'status'; to: string; status: Status }
  | { kind: 'tick'; to: string; damage: number; status: 'brand' | 'gift'; down: boolean }
  | { kind: 'miss'; from: string; to: string }
  | { kind: 'skip'; who: string }

export function fight(seed: string, team: Unit[], foes: Unit[], o: Options = {}) {
  let n = 0
  const roll = () => chance(`kampf:${seed}:${n++}`)
  const live = (u: Unit, side: 0 | 1, i: number): Live => {
    const mult = side === 1 ? (o.foeMult ?? 1) : 1
    // Großputz-2: +15 % LP und Abwehr, Polierglanz-2: +10 Krit.
    const tank = (u.sets.grossputz ?? 0) >= 2 ? 1.15 : 1
    const stats = {
      ...u.stats,
      lp: u.stats.lp * mult * tank * (side === 0 ? (o.lpMult ?? 1) : 1),
      atk: u.stats.atk * mult * (side === 0 ? (o.atkMult ?? 1) : 1),
      def: u.stats.def * mult * tank,
      crit: u.stats.crit + ((u.sets.polierglanz ?? 0) >= 2 ? 10 : 0),
    }
    const max = Math.round(stats.lp)
    const shield = side === 0 ? max * ((o.teamShield ?? 0) + ((u.sets.seifenblasen ?? 0) >= 2 ? 0.1 : 0)) : 0
    const has = (e: Effect) => !!u.effects?.includes(e)
    return {
      ...u,
      key: `${side === 0 ? 'a' : 'b'}${i}`,
      stats,
      side,
      max,
      hp: max,
      gauge: has('summkappe') ? 100 : roll() * 50,
      energy: 0,
      shield,
      burn: 0,
      burnDmg: 0,
      poisonDmg: 0,
      poison: 0,
      poisonTurns: 0,
      slow: 0,
      blind: false,
      attacks: 0,
      turns: 0,
      saved: false,
      revived: false,
      dodge: has('schlierenspiegel') ? 2 : 0,
      stuck: false,
    }
  }
  const all = [...team.map((u, i) => live(u, 0, i)), ...foes.map((u, i) => live(u, 1, i))]
  const events: Event[] = []
  const has = (u: Live, e: Effect) => !!u.effects?.includes(e)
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
      if (roll() < 0.5) {
        events.push({ kind: 'miss', from: a.key, to: t.key })
        return 0
      }
    }
    if (t.dodge > 0) {
      t.dodge--
      events.push({ kind: 'miss', from: a.key, to: t.key })
      return 0
    }
    const crit = roll() * 100 < a.stats.crit + (t.burn > 0 && has(a, 'grillzange') ? 25 : 0)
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
    events.push({ kind: 'hit', from: a.key, to: t.key, damage: d, crit, special, down: t.hp === 0 })
    if (t.hp === 0) revive(t)
    if (has(t, 'funkenwolle') && a.hp > 0) {
      const back = Math.max(1, Math.round(d * 0.15))
      a.hp = Math.max(0, a.hp - back)
      events.push({ kind: 'hit', from: t.key, to: a.key, damage: back, crit: false, special: false, down: a.hp === 0 })
      if (a.hp === 0) revive(a)
    }
    if (has(a, 'klebeloeffel') && t.hp > 0 && roll() < 0.15) {
      t.stuck = true
      events.push({ kind: 'status', to: t.key, status: 'fest' })
    }
    if (set(a, 'staubsauger', 2)) heal(a, d * 0.08)
    if (t.hp === 0 && set(a, 'staubsauger', 3)) heal(a, a.max * 0.15)
    if (set(a, 'grillmeister', 2) && roll() < 0.2) burn(a, t)
    if (set(a, 'kompost', 2) && roll() < 0.2) poison(a, t)
    if (crit && set(a, 'polierglanz', 3) && t.hp > 0) {
      t.blind = true
      events.push({ kind: 'status', to: t.key, status: 'blind' })
    }
    return d
  }
  const heal = (u: Live, amount: number) => {
    const a = Math.round(Math.min(u.max - u.hp, amount))
    if (a <= 0 || u.hp <= 0) return
    u.hp += a
    events.push({ kind: 'heal', to: u.key, amount: a })
  }
  // Schleimkugel: einmal pro Kampf mit 30 % LP wieder aufstehen.
  const revive = (u: Live) => {
    if (!has(u, 'schleimkugel') || u.revived) return
    u.revived = true
    u.hp = Math.round(u.max * 0.3)
    events.push({ kind: 'heal', to: u.key, amount: u.hp })
  }
  // Brand und Gift richten sich nach dem Angriff dessen, der sie setzt, nicht nach den LP des Ziels (sonst wären Bosse zu leicht).
  const burn = (a: Live, t: Live) => {
    t.burn = 3
    t.burnDmg = a.stats.atk * 0.4 * (set(a, 'grillmeister', 3) ? 2 : 1)
    events.push({ kind: 'status', to: t.key, status: 'brand' })
  }
  const poison = (a: Live, t: Live) => {
    t.poison = Math.min(3, t.poison + 1)
    t.poisonDmg = a.stats.atk * 0.25
    t.poisonTurns = 3
    events.push({ kind: 'status', to: t.key, status: 'gift' })
  }
  const slow = (t: Live) => {
    t.slow = 2
    events.push({ kind: 'status', to: t.key, status: 'langsam' })
  }
  const blind = (t: Live) => {
    t.blind = true
    events.push({ kind: 'status', to: t.key, status: 'blind' })
  }

  // Elite-Gegner im Turm: normale Angriffe setzen zu 20 % den Zustand ihres Elements, Wasser schützt sich selbst.
  const eliteStatus = (a: Live, t: Live) => {
    const e = a.elements[0]
    if (e === 'feuer') burn(a, t)
    else if (e === 'natur') poison(a, t)
    else if (e === 'luft') slow(t)
    else if (e === 'licht') blind(t)
    else if (e === 'wasser') {
      a.shield += a.max * 0.1
      events.push({ kind: 'status', to: a.key, status: 'schild' })
    }
  }

  // Spezialattacke nach dem ersten Element, Stufe 2 und 3 machen sie stärker. Konfettikanone: trifft alle Gegner
  // (Wasser heilt dann alle eigenen um die Hälfte).
  const special = (a: Live) => {
    const m = a.unique ? 1.5 : 1 + 0.25 * a.stage
    const e = a.elements[0]
    const wide = has(a, 'konfettikanone') || !!a.unique
    if (e === 'wasser') {
      if (wide) for (const u of alive(a.side)) heal(u, u.max * 0.1 * m)
      else {
        const ally = alive(a.side).reduce((x, y) => (y.hp / y.max < x.hp / x.max ? y : x))
        heal(ally, ally.max * 0.2 * m)
      }
    }
    const targets = e === 'wasser' ? [] : wide ? alive(a.side === 0 ? 1 : 0) : [target(a.side)]
    const hit = a.unique ? m * 0.6 : m
    for (const t of targets) {
      if (e === 'feuer') {
        damage(a, t, 1.5 * hit, true)
        if (t.hp > 0) burn(a, t)
      } else if (e === 'natur') {
        damage(a, t, 1.2 * hit, true)
        if (t.hp > 0) poison(a, t)
      } else if (e === 'luft') {
        damage(a, t, 0.7 * hit, true)
        if (t.hp > 0) damage(a, t, 0.7 * hit, true)
        if (t.hp > 0) slow(t)
      } else if (e === 'licht') {
        damage(a, t, 1.2 * hit, true)
        if (t.hp > 0) blind(t)
      } else damage(a, t, 1.8 * hit, true, true)
      // Zweites Element: dessen Zustand kommt dazu.
      const second = a.elements[1]
      if (second && t.hp > 0) {
        if (second === 'feuer') burn(a, t)
        if (second === 'natur') poison(a, t)
        if (second === 'luft') slow(t)
        if (second === 'licht') blind(t)
      }
    }
    if (set(a, 'seifenblasen', 3)) for (const u of alive(a.side)) heal(u, u.max * 0.05)
  }

  const tick = (u: Live) => {
    const out = (dmg: number, status: 'brand' | 'gift') => {
      const d = Math.max(1, Math.round(dmg))
      u.hp = Math.max(0, u.hp - d)
      events.push({ kind: 'tick', to: u.key, damage: d, status, down: u.hp === 0 })
      if (u.hp === 0) revive(u)
    }
    if (u.burn > 0) {
      out(u.burnDmg, 'brand')
      u.burn--
    }
    if (u.poisonTurns > 0 && u.hp > 0) {
      out(u.poisonDmg * u.poison, 'gift')
      if (--u.poisonTurns === 0) u.poison = 0
    }
  }

  // Kampfstart: Fettkrone lässt alle Gegner brennen, Duftflakon verlangsamt sie.
  for (const u of all) {
    const them = all.filter((x) => x.side !== u.side)
    if (has(u, 'fettkrone')) for (const t of them) burn(u, t)
    if (has(u, 'duftflakon')) for (const t of them) slow(t)
  }
  for (const u of all) if (u.shield > 0) events.push({ kind: 'status', to: u.key, status: 'schild' })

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
      a.turns++
      if (has(a, 'pfuetzenstiefel') && a.turns % 3 === 0) heal(a, a.max * 0.06)
      if (a.stuck) {
        a.stuck = false
        events.push({ kind: 'skip', who: a.key })
        continue
      }
      const ready = a.energy >= 100
      events.push({ kind: 'act', who: a.key, special: ready })
      if (ready) {
        a.energy = 0
        special(a)
      } else {
        a.attacks++
        const t = target(a.side)
        damage(a, t, 1, false)
        if (set(a, 'wirbelwind', 3) && a.attacks % 3 === 0 && t.hp > 0) damage(a, t, 1, false)
        if (o.elite && a.side === 1 && t.hp > 0 && roll() < 0.2) eliteStatus(a, t)
        a.energy += 50
        if (a.energy >= 100) events.push({ kind: 'ready', who: a.key })
      }
    }
  }
  const share = (side: 0 | 1) => all.filter((u) => u.side === side).reduce((s, u) => s + u.hp / u.max, 0) / all.filter((u) => u.side === side).length
  const won = !alive(1).length || (alive(0).length > 0 && share(0) > share(1))
  return { won, events, left: share(0) }
}

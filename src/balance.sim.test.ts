// Balancing-Simulation für Kampf 2.0 und Items. Läuft nur mit SIM=1 (npx vitest run src/balance.sim.test.ts mit SIM=1).
// Ausgangspunkt ist euer Spielstand vom 10.12.2026 (Monster-XP inklusive Früchte).
import { describe, it } from 'vitest'
import { setVar, fight, baseStats, addStats, type Unit, type Stats, type SetId, type Options } from './combat'
import { LEADERS, rollFoes, weakened, simulate, bestTeam, fighterOf, type Fighter, type Potion } from './arena'
import { BOSSES, winChance } from './bosses'
import { MONSTERS, levelFor, xpForLevel, type Monster, type MonsterElement } from './game'
import { chance } from './eggs'

// Node-Umgebung ohne Node-Typen im App-Build.
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env

const BASE_XP: Record<string, number> = { '6': 1874, '5': 1551, '10': 1381, '3': 1220, '7': 1139, '2': 1056, '9': 929, '11': 711, '1': 698, '26': 332, '8': 315, '4': 120, '12': 90 }
const XP = BASE_XP
const OURS = MONSTERS.filter((m) => XP[m.id] !== undefined)
const WEEKS_SO_FAR = 7.7

// Item-Werte: eine Einheit je Wert. Gewöhnlich 1 Wert, selten 2 Werte × 1,25, episch 2 × 1,75, legendär 3 × 2.
const IT = Number(env.ITEM ?? 0.5)
const U: Stats = { lp: 20 * IT, atk: 4 * IT, def: 3 * IT, spd: 3 * IT, crit: 4 * IT }
type Gear = 'ohne' | 'frueh' | 'voll' | 'max'
const SET_OF: Record<MonsterElement, SetId> = { wasser: 'seifenblasen', feuer: 'grillmeister', natur: 'kompost', luft: 'wirbelwind', licht: 'polierglanz', ohne: 'grossputz' }
function gearBonus(g: Gear): Partial<Stats> {
  if (g === 'ohne') return {}
  if (g === 'frueh') return { atk: U.atk, lp: U.lp * 1.25, def: U.def * 1.25, crit: U.crit }
  const star = g === 'max' ? 1.3 : 1.1
  return { atk: U.atk * 1.75 * 2 * star, crit: U.crit * 1.75 * star, lp: U.lp * 1.75 * star, def: U.def * 1.75 * star, spd: U.spd * 1.75 * star }
}
const unitOf = (f: Fighter, gear: Gear, row: 'vorne' | 'hinten' = 'vorne'): Unit => ({
  id: f.id,
  elements: f.elements,
  stage: f.stage,
  row,
  stats: addStats(baseStats(f.level, f.elements), gearBonus(gear)),
  sets: gear === 'voll' || gear === 'max' ? { [SET_OF[f.elements[0]]]: 3 } : {},
})
const teamUnits = (fs: Fighter[], gear: Gear) => fs.map((f, i) => unitOf(f, gear, i < Math.ceil(fs.length / 2) ? 'vorne' : 'hinten'))
// Arena-Gegner bekommen einen Anteil eurer Item-Werte (wachsen mit wie beim Level), Turm und Bosse nicht.
const foeUnits = (fs: Fighter[], g: Gear = 'ohne', k = 0) => fs.map((f) => ({ ...unitOf(f, 'ohne'), stats: addStats(unitOf(f, 'ohne').stats, gearBonus(g), k), sets: {} }))

const POTION: Record<Potion, (m: boolean) => Options> = {
  schild: (m) => ({ teamShield: m ? 0.15 : 0.1 }),
  kraft: (m) => ({ atkMult: m ? 1.2 : 1.1 }),
  leben: (m) => ({ lpMult: m ? 1.2 : 1.1 }),
  element: (m) => ({ advantage: 1.4, theirs: m ? 0.9 : 1 }),
}
const pct = (x: number) => `${Math.round(100 * x)} %`

describe.skipIf(!env.SIM)('Balancing', () => {
  setVar(Number(env.VAR ?? 0.3))
  it('Arena: alt gegen neu', () => {
    const foeMult = Number(env.FOE ?? 0.97)
    // UP=7 hebt jedes Monster um 7 Level (höchstens 30).
    const XP = env.UP ? Object.fromEntries(OURS.map((m) => [m.id, xpForLevel(Math.min(30, levelFor(BASE_XP[m.id]) + Number(env.UP)))])) : BASE_XP
    const normal = LEADERS.filter((l) => !l.special && OURS.filter((m) => l.elements.includes(m.element)).length >= 2)
    const rows: string[] = []
    let old = 0, n = 0
    const nw: Record<Gear, number> = { ohne: 0, frueh: 0, voll: 0, max: 0 }
    for (const l of normal)
      for (let w = 0; w < 60; w++) {
        const foes = weakened(rollFoes(`w${w}`, l, OURS, XP), 3)
        const team = bestTeam(OURS, XP, foes, foes.length).map((m) => fighterOf(m, XP))
        const potion = (['schild', 'kraft', 'leben', 'element'] as Potion[])[w % 4]
        old += +simulate(`${l.id}${w}`, team, foes, potion, true).won
        for (const g of Object.keys(nw) as Gear[]) nw[g] += +fight(`${l.id}${w}${g}`, teamUnits(team, g), foeUnits(foes, g, Number(env.K ?? 1)), { ...POTION[potion](true), foeMult: foes.length > 3 ? Number(env.FOE4 ?? 0.93) : foeMult }).won
        n++
      }
    rows.push(`Arena voll vorbereitet (3 Trainings, Meistertrank), ${n} Kämpfe, Gegner-Faktor ${foeMult}`)
    rows.push(`  heute (alter Kampf): ${pct(old / n)}`)
    for (const g of Object.keys(nw) as Gear[]) rows.push(`  neu, Items ${g}: ${pct(nw[g] / n)}`)
    console.log(rows.join('\n'))
  })

  it('Bosse: alte Formel gegen neuen Kampf', () => {
    const bLp = Number(env.BLP ?? 7.5), bAtk = Number(env.BATK ?? 2.6), MOOD = Number(env.MOOD ?? 0.5)
    const out: string[] = [`Boss-LP-Faktor ${bLp}, Boss-Angriff-Faktor ${bAtk}`]
    for (const weak of [0.2, 0.5, 0.8]) {
      let old = 0, n = 0
      const nw: Record<Gear, number> = { ohne: 0, frueh: 0, voll: 0, max: 0 }
      for (const b of BOSSES) {
        const trupp = [...OURS].sort((a, z) => XP[z.id] - XP[a.id]).slice(0, 3)
        // LV=18 schickt den Trupp mit Level 18, BOSSLV=12 hält den Boss auf festem Level statt eurem Schnitt.
        const xp = env.LV ? Object.fromEntries(trupp.map((m) => [m.id, xpForLevel(Number(env.LV))])) : XP
        old += winChance(b, weak * 1000, 1000, trupp, xp).total / 100
        const team = trupp.map((m) => fighterOf(m, xp))
        const mean = team.reduce((s, f) => s + f.level, 0) / 3
        // BSCALE: Boss wächst nur zu diesem Anteil mit eurem Level über dem heutigen Schnitt (11,3).
        const avg = env.BOSSLV ? Number(env.BOSSLV) : 11.33 + Number(env.BSCALE ?? 0.85) * (mean - 11.33)
        // Boss: Tagesform 0,7 bis 1,3 je Kampf, wächst mit euren Items mit (Anteil K, dreifach, weil er allein kämpft).
        const bossOf = (g: Gear, mood: number): Unit => {
          const s = baseStats(avg, [b.element])
          const scaled = { ...s, lp: s.lp * bLp * mood * (1 - weak * Number(env.BW ?? 0.7)), atk: s.atk * bAtk * mood }
          return { id: b.slug, elements: [b.element], stage: 2, row: 'vorne', sets: {}, stats: addStats(scaled, gearBonus(g), 3 * Number(env.KB ?? 0.4)) }
        }
        for (const g of Object.keys(nw) as Gear[]) for (let i = 0; i < 40; i++) nw[g] += +fight(`${b.slug}${weak}${g}${i}`, teamUnits(team, g), [bossOf(g, 1 - MOOD + 2 * MOOD * chance(`mood${b.slug}${weak}${i}`))]).won / 40
        n++
      }
      out.push(`  geschwächt ${pct(weak)}: Formel ${pct(old / n)} · neu ${(Object.keys(nw) as Gear[]).map((g) => `${g} ${pct(nw[g] / n)}`).join(' · ')}`)
    }
    console.log(out.join('\n'))
  })

  it('Turm: Etagen über die Zeit', () => {
    const GROW = Number(env.GROW ?? 0.5), ELITE = Number(env.ELITE ?? 0.04)
    const ELS: MonsterElement[] = ['wasser', 'feuer', 'natur', 'luft', 'licht']
    const floor = (k: number): Fighter[] => {
      const size = k <= 15 ? 3 : k <= 30 ? 4 : 5
      const level = Math.round(3 + GROW * k)
      const a = ELS[Math.floor(chance(`turm:${k}:a`) * 5)], b = ELS[Math.floor(chance(`turm:${k}:b`) * 5)]
      return Array.from({ length: size }, (_, i) => ({ id: `t${k}${i}`, stage: level >= 25 ? 2 : level >= 10 ? 1 : 0, level, elements: [i % 2 ? b : a] }))
    }
    // XP wächst wie bisher je Monster; Items nach Wochen: 1 Woche ohne, bis Woche 12 früh, dann volle Sets, ab Woche 28 mit Sternen.
    const at = (m: Monster, week: number) => XP[m.id] + (XP[m.id] / WEEKS_SO_FAR) * week
    const gearAt = (week: number): Gear => (week < 1 ? 'ohne' : week < 12 ? 'frueh' : week < 28 ? 'voll' : 'max')
    const out: string[] = [`Gegner-Level 3 + ${GROW} × Etage, Elite ab 36 je Etage +${ELITE * 100} %`]
    let k = 1
    for (let day = 0; day < 7 * 52 && k <= 50; day++) {
      const week = day / 7
      const xp = Object.fromEntries(OURS.map((m) => [m.id, at(m, week)]))
      for (let t = 0; t < 2 && k <= 50; t++) {
        const foes = floor(k)
        const team = bestTeam(OURS, xp, foes, foes.length).map((m) => fighterOf(m, xp))
        const opts = { foeMult: k > 35 ? 1 + ELITE * (k - 35) : 1 }
        if (fight(`turm${day}${t}`, teamUnits(team, gearAt(week)), foeUnits(foes), opts).won) k++
      }
      if (day % 7 === 6 && [1, 2, 4, 8, 13, 26, 39, 52].includes((day + 1) / 7)) {
        const top = Math.max(...OURS.map((m) => levelFor(xp[m.id])))
        out.push(`  Woche ${(day + 1) / 7}: Etage ${k - 1} geschafft · bestes Level ${top} · Items ${gearAt(week)}`)
      }
    }
    // Endgame-Check: Etage 50 mit Level 30
    const L30 = Object.fromEntries(OURS.map((m) => [m.id, xpForLevel(30)]))
    for (const g of ['ohne', 'voll', 'max'] as Gear[]) {
      let w = 0
      for (let i = 0; i < 100; i++) {
        const foes = floor(50)
        const team = bestTeam(OURS, L30, foes, 5).map((m) => fighterOf(m, L30))
        w += +fight(`e${i}${g}`, teamUnits(team, g), foeUnits(foes), { foeMult: 1 + ELITE * 15 }).won
      }
      out.push(`  Etage 50 mit Level 30, Items ${g}: ${w} %`)
    }
    console.log(out.join('\n'))
  })
})

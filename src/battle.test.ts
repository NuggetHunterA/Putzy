import { describe, expect, it } from 'vitest'
import { BOSSES } from './bosses'
import { arenaFoes, arenaOptions, bossUnit, estimate, foeUnit, runBattle, teamUnit, type Battle } from './battle'
import { inventory } from './items'
import { MONSTERS, xpForLevel } from './game'

const team = MONSTERS.filter((m) => !m.secret && !m.egg).slice(0, 3)
const xp = Object.fromEntries(team.map((m) => [m.id, xpForLevel(12)]))
const units = team.map((m, i) => teamUnit(m, xp, [], inventory([], []), i < 2 ? 'vorne' : 'hinten'))

describe('Kampf 2.0', () => {
  it('derselbe Kampf ergibt beim Nachspielen dasselbe', () => {
    const b: Battle = { id: 'x1', kind: 'arena', team: units, foes: arenaFoes(units.map((u) => ({ ...u })), units), options: arenaOptions('kraft', false, 3) }
    expect(runBattle(b)).toEqual(runBattle(JSON.parse(JSON.stringify(b))))
  })
  it('ein geschwächter Boss hat weniger LP', () => {
    const boss = BOSSES[0]
    expect(bossUnit(boss, units, 0.9, 's').stats.lp).toBeLessThan(bossUnit(boss, units, 0, 's').stats.lp)
  })
  it('Schwächen hebt die Siegchance', () => {
    const boss = BOSSES[0]
    const fresh = estimate(units, (s) => [bossUnit(boss, units, 0, s)], {})
    const weak = estimate(units, (s) => [bossUnit(boss, units, 0.9, s)], {})
    expect(weak).toBeGreaterThan(fresh)
  })
  it('stärkere Gegner senken die Chance', () => {
    const foes = units.map((u) => foeUnit({ id: u.id, stage: u.stage, level: u.level, elements: u.elements }))
    expect(estimate(units, foes, { foeMult: 1.5 })).toBeLessThan(estimate(units, foes, {}))
  })
})

import { describe, expect, it } from 'vitest'
import { BOSSES } from './bosses'
import { ITEMS, MAX_STARS, PITY, SETS, canScrap, canStar, dry, inventory, itemById, rollChest, scrapFruits, trophyOf, winChest, type Chest, type Craft } from './items'
import { FLOORS, GUARDIANS, firstClearChests, floorFoes, floorLevel, floorSize, foeMultOf, topFloor } from './tower'
import { UNIQUES } from './arena'
import { MONSTERS } from './game'

const chest = (items: string[], at: string, kind: Chest['kind'] = 'klein'): Chest => ({ id: at, ref: at, kind, items, person: 'adrian', got_at: at, opened_at: at })

describe('Item-Katalog', () => {
  it('hat 58 Items in den geplanten Seltenheiten', () => {
    expect(ITEMS).toHaveLength(58)
    const n = (r: string) => ITEMS.filter((i) => i.rarity === r).length
    expect([n('gew'), n('sel'), n('epi'), n('leg')]).toEqual([12, 12, 24, 10])
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(58)
  })
  it('jedes Set hat drei Teile, einen pro Platz', () => {
    for (const s of Object.keys(SETS)) expect(ITEMS.filter((i) => i.set === s).map((i) => i.slot).sort()).toEqual(['anhaenger', 'hut', 'werkzeug'])
  })
  it('jeder Boss hat eine Trophäe und jedes Item ein Bild', () => {
    for (const b of BOSSES) expect(trophyOf(b.slug).rarity).toBe('leg')
    const files = Object.keys(import.meta.glob('../public/items/*.webp'))
    for (const i of ITEMS) expect(files).toContain(`../public/items/${i.id}.webp`)
  })
})

describe('Truhen', () => {
  it('würfeln fest aus dem Schlüssel', () => {
    expect(rollChest('turm:3', 'gross', [], {})).toEqual(rollChest('turm:3', 'gross', [], {}))
    expect(rollChest('turm:3', 'gross', [], {})).toHaveLength(2)
  })
  it('kleine Truhe trifft ungefähr 68/27/5', () => {
    const got = Array.from({ length: 4000 }, (_, i) => itemById(rollChest(`t${i}`, 'klein', [], {})[0]).rarity)
    const share = (r: string) => got.filter((x) => x === r).length / got.length
    expect(share('gew')).toBeCloseTo(0.68, 1)
    expect(share('sel')).toBeCloseTo(0.27, 1)
    expect(share('epi')).toBeCloseTo(0.05, 1)
  })
  it('Elite-Truhe ist nie gewöhnlich', () => {
    for (let i = 0; i < 200; i++) for (const id of rollChest(`w${i}`, 'waechter', [], {})) expect(itemById(id).rarity).not.toBe('gew')
  })
  it('Glücksschutz: nach 15 Truhen ohne Episch ist das erste Item episch', () => {
    const plain = ITEMS.find((i) => i.rarity === 'gew')!.id
    const chests = Array.from({ length: PITY }, (_, i) => chest([plain], `2026-12-${String(i + 1).padStart(2, '0')}`))
    expect(dry(chests)).toBe(PITY)
    for (let i = 0; i < 20; i++) expect(itemById(rollChest(`p${i}`, 'klein', chests, {})[0]).rarity).toBe('epi')
    expect(dry([...chests, chest([ITEMS.find((i) => i.rarity === 'epi')!.id], '2026-12-30')])).toBe(0)
  })
  it('Trophäen-Truhen zählen nicht für den Glücksschutz', () => {
    expect(dry([chest(['fettkrone'], '2026-12-01', 'trophaee')])).toBe(0)
  })
  it('Glückspilz gibt nur manchmal ein Extra-Item', () => {
    const extra = Array.from({ length: 1000 }, (_, i) => winChest(`g${i}`, 'klein', [], {}, true).length - 1)
    const share = extra.reduce((a, b) => a + b, 0) / extra.length
    expect(share).toBeGreaterThan(0.05)
    expect(share).toBeLessThan(0.15)
  })
})

describe('Werkstatt', () => {
  const id = ITEMS[0].id
  const craft = (kind: Craft['kind'], n: number): Craft => ({ id: `${kind}${n}`, item: id, kind, person: 'adrian', at: '' })
  it('Sterne bis 3, danach zerlegen', () => {
    const chests = [chest(Array(6).fill(id), 'a')]
    expect(canStar(inventory(chests, []), id)).toBe(true)
    const crafts = [craft('stern', 1), craft('stern', 2), craft('stern', 3)]
    const inv = inventory(chests, crafts)
    expect(inv.stars[id]).toBe(MAX_STARS)
    expect(inv.copies[id]).toBe(3)
    expect(canStar(inv, id)).toBe(false)
    expect(canScrap(inv, id)).toBe(true)
    expect(scrapFruits([craft('zerlegt', 1)])).toEqual(['beere'])
  })
  it('das letzte Exemplar lässt sich nicht verbrauchen', () => {
    const inv = inventory([chest([id], 'a')], [])
    expect(canStar(inv, id)).toBe(false)
    expect(canScrap(inv, id)).toBe(false)
  })
})

describe('Schmutz-Turm', () => {
  it('Größe, Level und Elite wie geplant', () => {
    expect([floorSize(1), floorSize(15), floorSize(16), floorSize(31), floorSize(FLOORS)]).toEqual([3, 3, 4, 5, 5])
    expect([floorLevel(1), floorLevel(50)]).toEqual([4, 28])
    expect(foeMultOf(35)).toBe(1)
    expect(foeMultOf(36)).toBeCloseTo(1.04)
  })
  it('Truhen beim ersten Sieg steigen mit der Höhe, Wächter geben eine Elite-Truhe dazu', () => {
    expect([1, 15, 16, 35, 36, 49].map(firstClearChests)).toEqual([['klein'], ['klein'], ['gross'], ['gross'], ['waechter'], ['waechter']])
    expect([10, 20, 30, 40, 50].map(firstClearChests)).toEqual([['klein', 'waechter'], ['gross', 'waechter'], ['gross', 'waechter'], ['waechter', 'waechter'], ['waechter', 'waechter']])
  })
  it('Wächter stehen vorne, Gegner sind fest', () => {
    for (const f of Object.keys(GUARDIANS).map(Number)) expect(floorFoes(f, UNIQUES)[0].id).toBe(GUARDIANS[f])
    expect(floorFoes(7, UNIQUES)).toEqual(floorFoes(7, UNIQUES))
  })
  it('verrät keine geheimen Monster, Ei-Monster oder ungesehenen Entwicklungen', () => {
    for (let f = 1; f <= FLOORS; f++)
      for (const foe of floorFoes(f, UNIQUES)) {
        if (Object.values(GUARDIANS).includes(foe.id)) continue
        const m = MONSTERS.find((x) => x.id === foe.id)!
        expect(m.secret || m.egg).toBeFalsy()
        expect(foe.stage).toBe(0)
      }
    expect(Math.max(...floorFoes(50, UNIQUES, () => true).slice(1).map((x) => x.stage))).toBeGreaterThan(0)
  })
  it('Fortschritt ist die höchste gewonnene Etage', () => {
    const run = (floor: number, won: boolean) => ({ id: `${floor}`, person: 'adrian' as const, day: '', floor, won, started_at: '' })
    expect(topFloor([])).toBe(0)
    expect(topFloor([run(1, true), run(2, true), run(3, false)])).toBe(2)
  })
})

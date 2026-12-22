// Team-Auswahl mit Aufstellung für Kampf 2.0: vorne wird zuerst angegriffen, hinten macht 10 % weniger Schaden.
// Monster antippen: nach vorne oder hinten schieben, wechseln oder die Ausrüstung öffnen. Darunter die Einschätzung.
import { useContext, useMemo, useState } from 'react'
import { TeamSheet } from './Arena'
import { factor, fighterImg, fighterName, fighterOf, type Fighter } from './arena'
import { useBack } from './back'
import { defaultRow, estimate, teamUnit, verdictOf, type BattleUnit } from './battle'
import type { Options, Row } from './combat'
import { backdrop, monsterById, type Monster } from './game'
import { gearOf, itemById, itemImg, SLOTS } from './items'
import { GearBox, ItemsContext } from './ItemsUI'

export type Pick = { id: string; row: Row }

type Props = {
  monsters: Monster[]
  away: Set<string>
  foes: Fighter[]
  size: number
  team: Pick[]
  onTeam: (t: Pick[]) => void
  // Gegner als Kämpfer zum Team (Arena: wachsen mit euren Items, Boss: mit Tagesform je Probe).
  foeUnits: (team: BattleUnit[]) => BattleUnit[] | ((seed: string) => BattleUnit[])
  options: Options
  against: string
  // Boss: Siegchance in Prozent statt nur leicht, ausgeglichen, schwer.
  percent?: boolean
}

export const VERDICT_TEXT = { leicht: 'Leicht', ausgeglichen: 'Ausgeglichen', schwer: 'Schwer' } as const

export function Lineup({ monsters, away, foes, size, team, onTeam, foeUnits, options, against, percent }: Props) {
  const ctx = useContext(ItemsContext)!
  const xp = ctx.monsterXp
  const [picking, setPicking] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const [gearFor, setGearFor] = useState<string | null>(null)
  const units = team.map((p) => teamUnit(monsterById(p.id), xp, ctx.gear, ctx.inv, p.row))
  const key = JSON.stringify([team, ctx.gear, ctx.inv.stars, foes, options])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const p = useMemo(() => estimate(units, foeUnits(units), options), [key])
  const v = verdictOf(p)
  const edge = (f: Fighter) => Math.max(...foes.map((foe) => factor(f.elements, foe.elements)))
  const move = (id: string, row: Row) => onTeam(team.map((x) => (x.id === id ? { ...x, row } : x)))

  const face = (pick: Pick) => {
    const m = monsterById(pick.id)
    const f = fighterOf(m, xp)
    const e = edge(f)
    const g = gearOf(m.id, ctx.gear, ctx.inv)
    return (
      <button key={pick.id} className="lu-m" onClick={() => setMenu(pick.id)}>
        {e !== 1 && <span className={`adv ${e > 1 ? 'up' : 'down'}`}>{e > 1 ? '▲' : '▼'}</span>}
        <span className="pic" style={{ background: backdrop(m.element) }}>
          <img src={fighterImg(f)} alt="" />
        </span>
        <b>
          {fighterName(f)} · {f.level}
        </b>
        <span className="lu-gear">
          {SLOTS.map((s) => {
            const it = g.items.find((i) => i.slot === s)
            return <span key={s} className={it ? it.rarity : 'empty'}>{it && <img src={itemImg(itemById(it.id))} alt="" />}</span>
          })}
        </span>
      </button>
    )
  }
  const box = (row: Row) => {
    const list = team.filter((x) => x.row === row)
    return (
      <div className={`lu-box ${row}`}>
        <h4>{row === 'vorne' ? 'Vorne · wird zuerst angegriffen' : 'Hinten · 10 % weniger Schaden'}</h4>
        <div className="lu-row">
          {list.map(face)}
          {team.length < size && (
            <button className="lu-m free" onClick={() => setPicking(true)}>
              <span className="pic">+</span>
              <b>frei</b>
            </button>
          )}
        </div>
      </div>
    )
  }
  const m = menu ? team.find((x) => x.id === menu) : undefined
  return (
    <>
      {box('vorne')}
      {box('hinten')}
      <span className="bhint">▲ im Vorteil · ▼ im Nachteil gegen {against}. Monster antippen: wechseln, nach vorne oder hinten schieben, Ausrüstung ändern.</span>
      <div className="lu-verdict">
        <b>Einschätzung</b>
        <span className={`lu-v ${v}`}>{!team.length ? '–' : percent ? `${Math.round(p * 100)} % Sieg` : VERDICT_TEXT[v]}</span>
      </div>
      {picking && (
        <TeamSheet
          monsters={monsters}
          away={away}
          xp={xp}
          foes={foes}
          size={size}
          ids={team.map((x) => x.id)}
          against={against}
          onDone={(ids) => {
            setPicking(false)
            onTeam(ids.map((id, i) => team.find((x) => x.id === id) ?? { id, row: defaultRow(i, ids.length) }))
          }}
        />
      )}
      {m && (
        <MenuSheet
          name={fighterName(fighterOf(monsterById(m.id), xp))}
          row={m.row}
          onRow={() => (move(m.id, m.row === 'vorne' ? 'hinten' : 'vorne'), setMenu(null))}
          onSwap={() => (setMenu(null), setPicking(true))}
          onGear={() => (setMenu(null), setGearFor(m.id))}
          onClose={() => setMenu(null)}
        />
      )}
      {gearFor && <GearSheet team={team} start={gearFor} xp={xp} onClose={() => setGearFor(null)} />}
    </>
  )
}

function MenuSheet({ name, row, onRow, onSwap, onGear, onClose }: { name: string; row: Row; onRow: () => void; onSwap: () => void; onGear: () => void; onClose: () => void }) {
  useBack(onClose)
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <h3>{name}</h3>
        <button className="btn big" onClick={onRow}>
          {row === 'vorne' ? '↓ Nach hinten' : '↑ Nach vorne'}
        </button>
        <button className="btn big" onClick={onSwap}>
          ⇄ Team ändern
        </button>
        <button className="btn big" onClick={onGear}>
          🧽 Ausrüstung
        </button>
      </div>
    </div>
  )
}

// Ausrüstung als großes Blatt: Kopf mit Monster, oben die anderen im Team zum Wechseln, Werte gleich offen.
function GearSheet({ team, start, xp, onClose }: { team: Pick[]; start: string; xp: Record<string, number>; onClose: () => void }) {
  useBack(onClose)
  const [id, setId] = useState(start)
  const pick = team.find((x) => x.id === id)!
  const monster = monsterById(id)
  const f = fighterOf(monster, xp)
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet tall" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <div className="gs-head">
          <span className="pic" style={{ background: backdrop(monster.element) }}>
            <img src={fighterImg(f)} alt="" />
          </span>
          <h3>
            {fighterName(f)}
            <small>
              Lv {f.level} · {pick.row === 'vorne' ? 'vorne' : 'hinten'}
            </small>
          </h3>
          <button className="btn" onClick={onClose}>
            Fertig
          </button>
        </div>
        {team.length > 1 && (
          <div className="gs-team">
            {team.map((x) => (
              <button key={x.id} className={x.id === id ? 'on' : ''} style={{ background: backdrop(monsterById(x.id).element) }} onClick={() => setId(x.id)} aria-label={fighterName(fighterOf(monsterById(x.id), xp))}>
                <img src={fighterImg(fighterOf(monsterById(x.id), xp))} alt="" />
              </button>
            ))}
          </div>
        )}
        <GearBox key={id} monster={monster} openStats />
      </div>
    </div>
  )
}

// Startaufstellung: Vorschlag (beste Monster), erste Hälfte vorne.
export const startTeam = (ids: string[]): Pick[] => ids.map((id, i) => ({ id, row: defaultRow(i, ids.length) }))

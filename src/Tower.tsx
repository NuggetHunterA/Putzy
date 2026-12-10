// Schmutz-Turm: Etagen von oben nach unten, die nächste hervorgehoben, darunter die geschafften. Unten der Stand von
// heute und „Etage n angreifen“. Eine geschaffte Etage antippen, um sie zu wiederholen (wieder eine kleine Truhe).
import { useState } from 'react'
import { UNIQUES, bestTeam, fighterImg, fighterName, type Fighter } from './arena'
import { useBack } from './back'
import { foeUnit } from './battle'
import { BEATS } from './expeditions'
import { ELEMENTS, PEOPLE, backdrop, dayString, type Element, type Monster, type MonsterElement, type Person } from './game'
import { Lineup, startTeam, type Pick } from './Lineup'
import type { Seen } from './db'
import { isDiscovered } from './pedia'
import { FLOORS, GUARDIANS, ELITE_FROM, floorFoes, floorLevel, foeMultOf, isGuardian, towerOptions, runToday, topFloor, type TowerRun } from './tower'

type Props = {
  person: Person
  monsters: Monster[]
  monsterXp: Record<string, number>
  away: Set<string>
  runs: TowerRun[]
  seen: Seen[]
  now: Date
  onBack: () => void
  onFight: (floor: number, team: Pick[]) => void
}

export const towerFoes = (floor: number, seen: Seen[]) => floorFoes(floor, UNIQUES, (m, stage) => isDiscovered(seen, m, stage))

export function Tower({ person, monsters, monsterXp, away, runs, seen, now, onBack, onFight }: Props) {
  useBack(onBack)
  const top = topFloor(runs)
  const next = Math.min(FLOORS, top + 1)
  const [floor, setFloor] = useState(next)
  const [fighting, setFighting] = useState(false)
  const today = dayString(now)
  const mine = runToday(runs, person, today)
  if (fighting) return <TowerFight floor={floor} seen={seen} monsters={monsters} monsterXp={monsterXp} away={away} onBack={() => setFighting(false)} onFight={(t) => { setFighting(false); onFight(floor, t) }} />
  const shown = Array.from({ length: Math.min(FLOORS, next + 2) }, (_, i) => Math.min(FLOORS, next + 2) - i)
  const done = top >= FLOORS
  return (
    <main className="screen tower-screen">
      <div className="bar">
        <button className="btn back" onClick={onBack} aria-label="Zurück">
          ←
        </button>
        <h1 className="bar-title">Schmutz-Turm</h1>
        <span className="tw-count">
          {top} von {FLOORS}
        </span>
      </div>
      <div className="tw-floors">
        {shown.map((k) => {
          const won = k <= top
          const foes = towerFoes(k, seen)
          const guard = isGuardian(k)
          const els = [...new Set(foes.flatMap((f) => f.elements))]
          return (
            <button key={k} className={`tw-floor${won ? ' won' : ''}${k === next && !won ? ' next' : ''}${k > next ? ' far' : ''}${k === floor ? ' sel' : ''}${guard ? ' guard' : ''}`} disabled={k > next} onClick={() => setFloor(k)}>
              <span className="tw-no">{k}</span>
              {guard && <img className="tw-guard" src={fighterImg(foes[0])} alt="" />}
              <span className="tw-info">
                {won ? (
                  <b>{guard ? 'Wächter besiegt' : 'Kleine Truhe'}</b>
                ) : k > next ? (
                  <b>???</b>
                ) : (
                  <>
                    <b>{guard ? `Wächter: ${fighterName(foes[0])}` : `${foes.length} Gegner · Lv ${floorLevel(k)}`}</b>
                    <small>
                      {els.map((e) => ELEMENTS[e].name).join(' und ')}
                      {k >= ELITE_FROM ? ' · Elite' : ''}
                    </small>
                  </>
                )}
              </span>
              {won ? <span className="tw-check">✓</span> : k === next ? <span className="tw-now">jetzt</span> : null}
            </button>
          )
        })}
      </div>
      <div className="tw-today">
        <span className="tw-who">
          <b>Heute</b>
          {(Object.keys(PEOPLE) as Person[]).map((p) => {
            const r = runToday(runs, p, today)
            return (
              <span key={p}>
                {PEOPLE[p]}: {r ? (r.won ? '✓ geschafft' : '✗ versucht') : 'frei'}
              </span>
            )
          })}
        </span>
        {done && <span className="bhint">Ganz oben! Geschaffte Etagen lassen sich weiter wiederholen.</span>}
        <button className="go-btn" disabled={!!mine} onClick={() => setFighting(true)}>
          {mine ? 'Morgen geht es weiter' : floor <= top ? `Etage ${floor} wiederholen` : `Etage ${floor} angreifen`}
        </button>
        <span className="bhint center">
          {floor <= top
            ? isGuardian(floor)
              ? 'Wiederholung: kleine Truhe und mit 20 % Chance ein Set-Teil.'
              : 'Wiederholung: wieder eine kleine Truhe.'
            : isGuardian(floor)
              ? 'Sieg: Wächter-Truhe mit 2 Items.'
              : 'Sieg: kleine Truhe. Geschaffte Etagen antippen, um sie zu wiederholen.'}
        </span>
      </div>
    </main>
  )
}

function TowerFight({ floor, seen, monsters, monsterXp, away, onBack, onFight }: { floor: number; seen: Seen[]; monsters: Monster[]; monsterXp: Record<string, number>; away: Set<string>; onBack: () => void; onFight: (t: Pick[]) => void }) {
  useBack(onBack)
  const foes = towerFoes(floor, seen)
  const free = monsters.filter((m) => !away.has(m.id))
  const size = Math.min(foes.length, free.length)
  const [team, setTeam] = useState(() => startTeam(bestTeam(free, monsterXp, foes, size).map((m) => m.id)))
  const els = [...new Set(foes.flatMap((f) => f.elements))].filter((e): e is Element => e !== 'ohne')
  const counter = (e: Element) => (Object.keys(BEATS) as Element[]).find((k) => BEATS[k] === e)!
  return (
    <main className="screen tower-screen">
      <div className="bar">
        <button className="btn back" onClick={onBack} aria-label="Zurück">
          ←
        </button>
        <h1 className="bar-title">Turm · Etage {floor}</h1>
      </div>
      <div className="icard">
        <span className="kicker">GEGNER{floor >= ELITE_FROM ? ` · ELITE +${Math.round((foeMultOf(floor) - 1) * 100)} %` : ''}</span>
        <span className="tw-foes">
          {foes.map((f, i) => (
            <FoeFace key={i} f={f} guard={i === 0 && floor in GUARDIANS} />
          ))}
        </span>
        <small className="tw-tip">
          {els.map((e) => ELEMENTS[e].name).join(' und ')}. {els.map((e) => `${ELEMENTS[counter(e)].name} schlägt ${ELEMENTS[e].name}`).join(', ')}.
        </small>
      </div>
      <Lineup
        monsters={monsters}
        away={away}
        foes={foes}
        size={size}
        team={team}
        onTeam={setTeam}
        foeUnits={() => foes.map((f) => foeUnit(f))}
        options={towerOptions(floor)}
        against="die Gegner"
      />
      <button className="go-btn" disabled={team.length === 0} onClick={() => onFight(team)}>
        Kampf starten
      </button>
    </main>
  )
}

function FoeFace({ f, guard }: { f: Fighter; guard?: boolean }) {
  const el = f.elements[0] as MonsterElement
  return (
    <span className={`tw-foe${guard ? ' guard' : ''}`}>
      <span className="pic" style={{ background: backdrop(el) }}>
        <img src={fighterImg(f)} alt="" />
      </span>
      <small>Lv {f.level}</small>
    </span>
  )
}

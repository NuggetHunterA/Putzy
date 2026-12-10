// Kampf-Szene für Kampf 2.0 (Arena, Bosse, Turm): spielt den festen Ablauf aus runBattle ab. Ist die Attacke eines
// eigenen Monsters bereit, leuchtet es. Kommt es dran, wartet die Szene bis zu 2 Sekunden auf ein Antippen, „Auto“ lässt
// alles durchlaufen. Das Ergebnis steht schon fest, beide Handys zeigen denselben Kampf.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fighterImg, fighterMove, fighterName } from './arena'
import { useBack } from './back'
import { runBattle, type Battle, type BattleUnit } from './battle'
import { BOSSES, bossImg } from './bosses'
import type { Status } from './combat'
import { ELEMENTS, backdrop } from './game'
import { ElementIcon } from './ElementIcon'

const AUTO_STORAGE = 'putzy.kampfAuto'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const bossOf = (u: BattleUnit) => (u.id.startsWith('boss:') ? BOSSES.find((b) => `boss:${b.slug}` === u.id) : undefined)
export const unitImg = (u: BattleUnit) => (bossOf(u) ? bossImg(bossOf(u)!) : fighterImg(u))
export const unitName = (u: BattleUnit) => bossOf(u)?.name ?? fighterName(u)
const unitMove = (u: BattleUnit) => (bossOf(u) ? 'Boss-Attacke' : fighterMove(u))

export const STATUS_ICON: Record<Status, string> = { brand: '🔥', gift: '☠️', langsam: '🐌', blind: '✨', schild: '🫧', fest: '🍚' }
// Wie viele eigene Züge ein Zustand sichtbar bleibt (nur Anzeige, gerechnet wird in combat.ts).
const STATUS_TURNS: Record<Status, number> = { brand: 3, gift: 3, langsam: 2, blind: 1, schild: 99, fest: 1 }

type Look = { hp: number; max: number; status: Partial<Record<Status, number>>; energy: number; acting: boolean; hit: number; pop: string | null; popKind: string }

const fresh = (units: { key: string }[], maxOf: Record<string, number>) =>
  Object.fromEntries(units.map((x) => [x.key, { hp: maxOf[x.key], max: maxOf[x.key], status: {}, energy: 0, acting: false, hit: 0, pop: null, popKind: '' } as Look]))

type Props = {
  battle: Battle
  // Überschrift der Gegnerseite (z. B. „Etage 8“, Leiter- oder Boss-Name) und eurer Seite (Name der Person).
  foeTitle: string
  teamTitle: string
  // Hintergrund der Bühne.
  scene?: string
  // Was nach dem Ergebnis kommt (Beute, Knöpfe); ohne children ein „Weiter“.
  result?: (won: boolean) => ReactNode
  // Arenaleiter: steht hinter seinem Team, kippt nach einer Niederlage.
  leader?: string
  onDone: () => void
}

export function BattleScene({ battle, foeTitle, teamTitle, scene, result, leader, onDone }: Props) {
  useBack(onDone)
  const sim = useMemo(() => runBattle(battle), [battle])
  const units = useMemo(() => [...battle.team.map((u, i) => ({ key: `a${i}`, u, side: 0 })), ...battle.foes.map((u, i) => ({ key: `b${i}`, u, side: 1 }))], [battle])
  // Volle LP wie im Kampf: Trank, Gegner-Faktor und Großputz-2 wirken auf die LP (siehe live in combat.ts).
  const maxOf = useMemo(() => {
    const m: Record<string, number> = {}
    for (const x of units) {
      const mult = x.side === 1 ? (battle.options.foeMult ?? 1) : (battle.options.lpMult ?? 1)
      m[x.key] = Math.round(x.u.stats.lp * mult * ((x.u.sets.grossputz ?? 0) >= 2 ? 1.15 : 1))
    }
    return m
  }, [battle, units])
  const [look, setLook] = useState(() => fresh(units, maxOf))
  const [end, setEnd] = useState(false)
  // Zugleiste: wer als Nächstes handelt, direkt aus dem gerechneten Ablauf. turn = Index des laufenden Zugs.
  const acts = useMemo(() => sim.events.flatMap((e) => (e.kind === 'act' ? [e.who] : [])), [sim])
  const [turn, setTurn] = useState(0)
  const [waiting, setWaiting] = useState<string | null>(null)
  const [auto, setAuto] = useState(() => localStorage.getItem(AUTO_STORAGE) === '1')
  const [fast, setFast] = useState(false)
  const autoRef = useRef(auto)
  const fastRef = useRef(fast)
  const tap = useRef<(() => void) | null>(null)
  useEffect(() => {
    autoRef.current = auto
    fastRef.current = fast
  }, [auto, fast])

  useEffect(() => {
    let alive = true
    const L = fresh(units, maxOf)
    const push = () => alive && setLook(structuredClone(L))
    const pace = (ms: number) => wait(fastRef.current ? ms / 3 : ms)
    const pop = (key: string, text: string, kind: string) => {
      L[key].pop = text
      L[key].popKind = kind
      L[key].hit++
    }
    let n = 0
    ;(async () => {
      push()
      await pace(700)
      for (const e of sim.events) {
        if (!alive) return
        if (e.kind === 'act') {
          setTurn(n++)
          for (const k in L) L[k].acting = false
          L[e.who].acting = true
          // Eigene Attacke: bis zu 2 Sekunden auf Antippen warten.
          if (e.special && e.who.startsWith('a') && !autoRef.current) {
            setWaiting(e.who)
            push()
            await new Promise<void>((done) => {
              const t = setTimeout(done, 2000)
              tap.current = () => {
                clearTimeout(t)
                done()
              }
            })
            tap.current = null
            setWaiting(null)
          }
          if (e.special) {
            L[e.who].energy = 0
            pop(e.who, `${unitMove(units.find((x) => x.key === e.who)!.u)}!`, 'move')
          } else L[e.who].energy = Math.min(100, L[e.who].energy + 50)
          // Zustände laufen mit den eigenen Zügen ab.
          for (const s of Object.keys(L[e.who].status) as Status[]) if (--L[e.who].status[s]! <= 0) delete L[e.who].status[s]
          push()
          await pace(e.special ? 650 : 350)
        } else if (e.kind === 'ready') {
          L[e.who].energy = 100
        } else if (e.kind === 'hit') {
          L[e.to].hp = Math.max(0, L[e.to].hp - e.damage)
          if (L[e.to].status.schild) delete L[e.to].status.schild
          pop(e.to, `−${e.damage}${e.crit ? '!' : ''}`, e.crit ? 'crit' : 'dmg')
          push()
          await pace(e.special ? 500 : 380)
        } else if (e.kind === 'tick') {
          L[e.to].hp = Math.max(0, L[e.to].hp - e.damage)
          pop(e.to, `−${e.damage}`, e.status)
          push()
          await pace(300)
        } else if (e.kind === 'heal') {
          L[e.to].hp = Math.min(L[e.to].max, L[e.to].hp + e.amount)
          pop(e.to, `+${e.amount}`, 'heal')
          push()
          await pace(380)
        } else if (e.kind === 'status') {
          L[e.to].status[e.status] = STATUS_TURNS[e.status]
          push()
        } else if (e.kind === 'miss') {
          pop(e.to, 'daneben', 'miss')
          push()
          await pace(350)
        } else if (e.kind === 'skip') {
          pop(e.who, 'klebt fest', 'miss')
          push()
          await pace(350)
        }
      }
      for (const k in L) L[k].acting = false
      push()
      await pace(500)
      if (alive) setEnd(true)
    })()
    return () => {
      alive = false
    }
  }, [sim, units, maxOf])

  const share = (side: number) => {
    const xs = units.filter((x) => x.side === side)
    return Math.round((xs.reduce((n, x) => n + look[x.key].hp / Math.max(1, look[x.key].max), 0) / xs.length) * 100)
  }
  const face = (x: (typeof units)[number], size: number) => {
    const l = look[x.key]
    const u = x.u
    const ready = x.side === 0 && l.energy >= 100
    const el = u.elements[0]
    return (
      <button
        key={x.key}
        className={`bt-unit${l.hp <= 0 ? ' down' : ''}${l.acting ? ' acting' : ''}${ready ? ' ready' : ''}${waiting === x.key ? ' waiting' : ''}`}
        style={{ width: size }}
        onClick={() => waiting === x.key && tap.current?.()}
        disabled={waiting !== x.key}
        aria-label={`${unitName(u)}, ${l.hp} von ${l.max} LP${waiting === x.key ? ', antippen für die Attacke' : ''}`}
      >
        <span className="bt-ring" style={{ ['--e' as string]: `${l.energy}%`, ['--c' as string]: ELEMENTS[el].strong }}>
          <img src={unitImg(u)} alt="" style={{ background: backdrop(el) }} />
        </span>
        <span className="bt-st">
          {(Object.keys(l.status) as Status[]).map((s) => (
            <i key={s}>{STATUS_ICON[s]}</i>
          ))}
        </span>
        <span className="hp">
          <span style={{ width: `${(l.hp / Math.max(1, l.max)) * 100}%` }} />
        </span>
        <span className="bt-lv">
          <ElementIcon element={el} /> Lv {u.level}
        </span>
        {l.pop && (
          <span key={l.hit} className={`bt-pop ${l.popKind}`}>
            {l.pop}
          </span>
        )}
        {waiting === x.key && <span className="bt-tap">Antippen: {unitMove(u)}!</span>}
      </button>
    )
  }
  const foes = units.filter((x) => x.side === 1)
  const front = units.filter((x) => x.side === 0 && x.u.row === 'vorne')
  const back = units.filter((x) => x.side === 0 && x.u.row === 'hinten')
  const size = Math.max(foes.length, front.length, back.length) > 3 ? 70 : 84

  return (
    <div className="bt" style={scene ? { backgroundImage: `linear-gradient(rgba(27,21,48,.25), rgba(27,21,48,.45)), url(${scene})` } : undefined}>
      <div className="bt-bars">
        <span className="bt-bar bt-them">
          <b>{foeTitle}</b>
          <span className="bt-fill">
            <span style={{ width: `${share(1)}%` }} />
          </span>
          <small>{share(1)} %</small>
        </span>
        <span className="bt-bar bt-us">
          <b>{teamTitle}</b>
          <span className="bt-fill">
            <span style={{ width: `${share(0)}%` }} />
          </span>
          <small>{share(0)} %</small>
        </span>
      </div>
      {!end && (
        <div className="bt-queue">
          <b>Zug</b>
          {acts.slice(turn, turn + 6).map((k, i) => {
            const x = units.find((y) => y.key === k)!
            return <img key={`${turn + i}`} className={`${i === 0 ? 'now' : ''} ${x.side ? 'them' : 'us'}`} src={unitImg(x.u)} alt="" />
          })}
        </div>
      )}
      {leader && <img className={`bt-leader${end && sim.won ? ' beaten' : ''}`} src={leader} alt="" />}
      <div className={`bt-row foes${leader ? ' led' : ''}`}>{foes.map((x) => face(x, foes.length === 1 ? Math.round(size * 1.6) : size))}</div>
      <div className="bt-field">
        <div className="bt-row">{front.map((x) => face(x, size))}</div>
        {back.length > 0 && <span className="bt-label">hinten</span>}
        <div className="bt-row">{back.map((x) => face(x, size))}</div>
      </div>
      {!end ? (
        <div className="bt-ctrl">
          <button className={`btn${fast ? ' on' : ''}`} onClick={() => setFast(!fast)}>
            ⏩ {fast ? 'Schnell' : 'Schneller'}
          </button>
          <button
            className={`btn sun${auto ? ' on' : ''}`}
            onClick={() => {
              localStorage.setItem(AUTO_STORAGE, auto ? '0' : '1')
              setAuto(!auto)
              if (!auto) tap.current?.()
            }}
          >
            🤖 Auto: {auto ? 'an' : 'aus'}
          </button>
        </div>
      ) : (
        <div className="bt-end">
          <span className={`bt-result ${sim.won ? 'won' : 'lost'}`}>{sim.won ? 'Sieg!' : 'Verloren'}</span>
          {result ? result(sim.won) : null}
          <button className="btn big" onClick={onDone}>
            Weiter
          </button>
        </div>
      )}
    </div>
  )
}

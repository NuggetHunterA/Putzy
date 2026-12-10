// Einführung der Items: drei Infoseiten zum Wischen, einmal je Person. Die letzte öffnet die Start-Truhe,
// Überspringen auch (die Truhe gibt es so oder so).
import { useRef, useState, type ReactNode } from 'react'

type Page = { kick: string; title: string; shots: string[]; points: [string, ReactNode][] }

const PAGES: Page[] = [
  {
    kick: 'Neu in Putzy',
    title: 'Eure Monster rüsten auf!',
    shots: ['/items/intro-steckbrief.webp'],
    points: [
      ['🧽', <>Jedes Monster hat <b>3 Plätze</b>: Werkzeug, Hut und Anhänger.</>],
      ['✨', <>Items geben <b>Werte</b>. Drei Teile eines Sets geben einen <b>Set-Bonus</b>.</>],
      ['⭐', <>Doppelte Items geben in der Werkstatt <b>Sterne</b>.</>],
    ],
  },
  {
    kick: 'Kampf 2.0',
    title: 'Ein neuer Kampf',
    shots: ['/items/intro-kampf.webp'],
    points: [
      ['📊', <><b>5 Werte</b>: LP, Angriff, Abwehr, Tempo und Krit.</>],
      ['💥', <>Ist die Leiste voll, <b>tippt ihr die Spezialattacke</b> an. Oder ihr lasst Auto kämpfen.</>],
      ['🛡️', <>Vorne steckt mehr ein, hinten ist sicherer. <b>Typen-Vorteile</b> bleiben.</>],
    ],
  },
  {
    kick: 'Abenteuer',
    title: "Wo gibt's Items?",
    shots: ['/items/intro-turm.webp', '/items/intro-truhe.webp'],
    points: [
      ['🏰', <><b>Schmutz-Turm</b>: 50 Etagen, jede gibt eine Truhe.</>],
      ['🧭', <>Auch <b>Expeditionen, Arena, Bosse</b> und manchmal eine erledigte Aufgabe.</>],
      ['🎁', <>Zum Start wartet auf jeden von euch <b>eine Truhe</b>.</>],
    ],
  },
]

export function ItemsIntro({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(0)
  const x0 = useRef<number | null>(null)
  const page = PAGES[n]
  const last = n === PAGES.length - 1
  const go = (d: number) => setN((i) => Math.max(0, Math.min(PAGES.length - 1, i + d)))
  return (
    <div
      className="ii"
      onTouchStart={(e) => (x0.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (x0.current === null) return
        const dx = e.changedTouches[0].clientX - x0.current
        x0.current = null
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
      }}
    >
      <button className="ii-skip" style={{ visibility: last ? 'hidden' : 'visible' }} onClick={onDone}>
        Überspringen
      </button>
      <div className="ii-page" key={n}>
        <span className="ii-kick">{page.kick}</span>
        <h1>{page.title}</h1>
        <div className="ii-shots">
          {page.shots.map((s, i) => (
            <span key={s} className={`ii-shot ${page.shots.length === 1 ? 'one' : i === 0 ? 'a' : 'b'}`}>
              <img src={s} alt="" />
            </span>
          ))}
        </div>
        <ul className="ii-points">
          {page.points.map(([icon, text], i) => (
            <li key={i}>
              <span className="i">{icon}</span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="ii-dots">
        {PAGES.map((_, i) => (
          <button key={i} className={i === n ? 'on' : ''} onClick={() => setN(i)} aria-label={`Seite ${i + 1}`} />
        ))}
      </div>
      <button className="btn sun big ii-go" onClick={() => (last ? onDone() : go(1))}>
        {last ? 'Truhe öffnen' : 'Weiter'}
      </button>
    </div>
  )
}

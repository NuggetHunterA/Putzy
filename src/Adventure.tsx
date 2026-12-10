// Abenteuer: Expeditionen, Arena und Schmutz-Turm auf einer Seite. Roter Punkt, wo etwas auf euch wartet (nicht für die
// Arena: gekämpft wird meist erst am Sonntag, sonst wäre der Punkt fast immer da).
import { leaderImg, type ArenaFight, type Leader } from './arena'
import { useBack } from './back'
import { TOWER_LEVEL } from './tower'

type Props = {
  homecomings: number
  away: number
  arena: { leader: Leader; fight?: ArenaFight } | null
  tower: { open: boolean; top: number; free: boolean; name: string }
  onBack: () => void
  onExpeditions: () => void
  onArena: () => void
  onTower: () => void
}

export function Adventure({ homecomings, away, arena, tower, onBack, onExpeditions, onArena, onTower }: Props) {
  useBack(onBack)
  return (
    <main className="screen">
      <div className="bar">
        <button className="btn back" onClick={onBack} aria-label="Zurück">
          ←
        </button>
        <h1 className="bar-title">Abenteuer</h1>
      </div>
      <button className="adv-card" style={{ backgroundImage: 'url(/expedition/kulisse-dschungel.webp)' }} onClick={onExpeditions}>
        <img className="adv-fig" src="/expedition/kiste-super-zu.webp" alt="" />
        <b>Expeditionen</b>
        <small>{[homecomings ? `${homecomings} Trupp${homecomings > 1 ? 's' : ''} zurück` : '', away ? `${away} unterwegs` : ''].filter(Boolean).join(' · ') || 'Trupp losschicken'}</small>
        {homecomings > 0 && <span className="red-dot" />}
      </button>
      <button className="adv-card" style={{ backgroundImage: 'url(/arena/arena-hintergrund.webp)' }} disabled={!arena} onClick={onArena}>
        {arena && <img className="adv-fig" src={leaderImg(arena.leader)} alt="" />}
        <b>Arena</b>
        <small>{arena ? `${arena.leader.name} · ${arena.fight ? (arena.fight.won ? 'Sieg ✓' : 'verloren') : 'dein Kampf ist offen'}` : 'ab Montag'}</small>
      </button>
      <button className="adv-card" style={{ backgroundImage: 'url(/expedition/kulisse-keller.webp)' }} disabled={!tower.open} onClick={onTower}>
        <img className="adv-fig" src="/arena/unique-fusselgolem.webp" alt="" />
        <b>Schmutz-Turm</b>
        <small>{tower.open ? `Etage ${tower.top} von 50 · ${tower.name}: ${tower.free ? 'Versuch frei' : 'morgen wieder'}` : `ab Level ${TOWER_LEVEL}`}</small>
        {tower.open && tower.free && <span className="red-dot" />}
      </button>
    </main>
  )
}

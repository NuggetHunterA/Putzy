// Truhen-Szene: Die Truhe wackelt, springt mit einem Lichtblitz auf, und die Items fliegen heraus und leuchten in der
// Farbe ihrer Seltenheit. Antippen öffnet sofort. Danach Anlegen (öffnet das Item-Detail) oder ab in den Beutel.
import { useEffect, useState } from 'react'
import { useBack } from './back'
import { CHESTS, RARITY, SETS, SLOT_NAME, chestImg, itemById, itemImg, type Chest } from './items'
import { ItemSheet } from './ItemsUI'

// Überschrift aus der Quelle des Funds (ref, siehe Chest in items.ts).
export function chestTitle(c: Chest) {
  const [src, a] = c.ref.split(':')
  if (src === 'turm') return c.ref.endsWith(':wh') ? `Etage ${a} wiederholt!` : `Etage ${a} geschafft!`
  if (src === 'arena') return 'Arena-Sieg!'
  if (src === 'boss') return 'Boss-Trophäe!'
  if (src === 'start') return 'Willkommens-Truhe'
  if (src === 'aufgabe') return 'Truhe gefunden!'
  return 'Neue Items!'
}

export function ChestScene({ chest, isNew, onDone }: { chest: Chest; isNew: (item: string) => boolean; onDone: () => void }) {
  useBack(onDone)
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)
  // Ob ein Item neu ist, steht beim Öffnen fest (danach zählt es schon zum Bestand).
  const [fresh] = useState(() => chest.items.map(isNew))
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1300)
    return () => clearTimeout(t)
  }, [])
  const kind = chest.kind
  const name = kind === 'trophaee' ? 'Trophäe' : CHESTS[kind].name
  return (
    <div className="chest-scene" onClick={() => setOpen(true)}>
      <h2 className="cs-title">{chestTitle(chest)}</h2>
      <span className="cs-kind">{name}</span>
      <span className={`cs-chest ${open ? 'open' : 'shake'}`}>
        <img src={chestImg(kind, open)} alt="" />
        {open && <span className="cs-flash" />}
      </span>
      {open && (
        <div className="cs-items">
          {chest.items.map((id, i) => {
            const it = itemById(id)
            return (
              <button key={i} className={`cs-item ${it.rarity}`} style={{ animationDelay: `${0.25 + i * 0.35}s`, ['--glow' as string]: RARITY[it.rarity].color }} onClick={(e) => (e.stopPropagation(), setDetail(id))}>
                <span className="cs-tag" style={{ background: RARITY[it.rarity].color }}>
                  {RARITY[it.rarity].name}
                  {fresh[i] ? ' · neu!' : ''}
                </span>
                <img src={itemImg(it)} alt="" />
                <b>{it.name}</b>
                <small>{it.set ? `Set ${SETS[it.set].name}` : it.effect ? it.text : SLOT_NAME[it.slot]}</small>
              </button>
            )
          })}
        </div>
      )}
      {open && (
        <div className="cs-btns">
          <button className="btn sun big" onClick={(e) => (e.stopPropagation(), setDetail(chest.items[0]))}>
            Anlegen
          </button>
          <button className="btn big" onClick={(e) => (e.stopPropagation(), onDone())}>
            In den Beutel
          </button>
        </div>
      )}
      {detail && <ItemSheet id={detail} onClose={() => setDetail(null)} />}
    </div>
  )
}

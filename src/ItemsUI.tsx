// Item-Bausteine: Item-Kachel, Item-Detail mit Werkstatt, Platz-Auswahl, Ausrüstungs-Box im Steckbrief und der
// Beutel im Pedia. Daten und Aktionen kommen über ItemsContext aus App.tsx.
import { createContext, useContext, useState } from 'react'
import { useBack } from './back'
import { STATUS_ICON } from './Battle'
import { baseStats, type Stat, type Stats, type Status } from './combat'
import { ElementCircle } from './ArenaIcons'
import { ElementIcon } from './ElementIcon'
import { BEATS, FRUITS, beatenBy } from './expeditions'
import { ELEMENTS, backdrop, elementsOf, levelFor, monsterById, stageFor, type Element, type Monster, type MonsterElement } from './game'
import {
  ITEMS, MAX_STARS, RARITY, SCRAP, SETS, SET_ORDER, SLOTS, SLOT_NAME, STAT_NAME, canScrap, canStar, fmt, gearOf, itemById, itemImg, owned, starred,
  type Gear, type Inventory, type Item, type Rarity, type Slot,
} from './items'

export type ItemsCtx = {
  inv: Inventory
  gear: Gear[]
  monsters: Monster[]
  monsterXp: Record<string, number>
  onEquip: (monster: string, slot: Slot, item: string) => void
  onUnequip: (monster: string, slot: Slot) => void
  onCraft: (item: string, kind: 'stern' | 'zerlegt') => void
}
export const ItemsContext = createContext<ItemsCtx | null>(null)
const useItems = () => useContext(ItemsContext)!

const STAT_ICON: Record<Stat, string> = { lp: '❤️', atk: '⚔️', def: '🛡️', spd: '💨', crit: '🎯' }
// Vergleich beim Anlegen: was sich an Werten ändert, wenn neu statt alt im Platz steckt.
function diffOf(inv: Inventory, next: string, old?: string) {
  const a = starred(itemById(next), inv.stars[next] ?? 0)
  const b = old ? starred(itemById(old), inv.stars[old] ?? 0) : {}
  return (['lp', 'atk', 'def', 'spd', 'crit'] as Stat[]).map((k) => [k, (a[k] ?? 0) - (b[k] ?? 0)] as const).filter(([, d]) => Math.abs(d) >= 0.05)
}
function Diff({ inv, next, old }: { inv: Inventory; next: string; old?: string }) {
  if (next === old) return null
  const d = diffOf(inv, next, old)
  if (!d.length) return <small className="it-diff">gleiche Werte</small>
  return (
    <small className="it-diff">
      {d.map(([k, v]) => (
        <span key={k} className={v > 0 ? 'up' : 'down'}>
          {v > 0 ? '▲' : '▼'} {STAT_NAME[k]} {v > 0 ? '+' : '−'}{fmt(Math.abs(v))}{k === 'crit' ? ' %' : ''}
        </span>
      ))}
    </small>
  )
}
const statText = (k: Stat, v: number) => `${STAT_NAME[k]} +${fmt(v)}${k === 'crit' ? ' %' : ''}`
const imgOf = (m: Monster, xp: number) => m.files[stageFor(m, levelFor(xp))]
const wearerOf = (gear: Gear[], item: string) => gear.find((g) => g.item === item)?.monster

export function Stars({ n }: { n: number }) {
  if (!n) return null
  return <span className="it-stars">{'★'.repeat(n)}</span>
}

// Kachel: farbiger Rand unten = Seltenheit, Bild oben links = wer es trägt, ×2 = Exemplare.
export function ItemTile({ item, onClick }: { item: Item; onClick?: () => void }) {
  const { inv, gear, monsterXp } = useItems()
  const have = owned(inv, item.id)
  const wearer = wearerOf(gear, item.id)
  const copies = inv.copies[item.id] ?? 0
  if (!have)
    return (
      <div className={`it ${item.rarity} unk`}>
        <span className="it-pic">
          <img src={itemImg(item)} alt="" loading="lazy" />
        </span>
        <b>???</b>
      </div>
    )
  return (
    <button className={`it ${item.rarity}`} onClick={onClick}>
      {wearer && <img className="it-wear" src={imgOf(monsterById(wearer), monsterXp[wearer] ?? 0)} alt="" style={{ background: backdrop(monsterById(wearer).element) }} />}
      {copies > 1 && <span className="it-cnt">×{copies}</span>}
      <span className="it-pic">
        <img src={itemImg(item)} alt="" loading="lazy" />
        <Stars n={inv.stars[item.id] ?? 0} />
      </span>
      <b>{item.name}</b>
    </button>
  )
}

function StatLine({ item, stars }: { item: Item; stars: number }) {
  const s = starred(item, stars)
  return (
    <span className="it-stats">
      {(Object.keys(s) as Stat[]).map((k) => (
        <span key={k}>
          {STAT_ICON[k]} {statText(k, s[k]!)}
        </span>
      ))}
    </span>
  )
}

// Set-Kasten: welche Teile ihr habt, wer sie trägt, was 2 und 3 Teile bringen.
function SetBox({ item, monster }: { item: Item; monster?: string }) {
  const { inv, gear } = useItems()
  const set = SETS[item.set!]
  const parts = ITEMS.filter((i) => i.set === item.set)
  const worn = monster ? gearOf(monster, gear, inv).sets[item.set!] ?? 0 : 0
  return (
    <div className="it-set">
      <b>
        Set {set.name} · {set.style}
        {monster ? ` · ${worn}/3 am Monster` : ''}
      </b>
      <span className={worn >= 2 ? 'on' : ''}>
        {worn >= 2 ? '✓' : '○'} 2 Teile: {set.two}
      </span>
      <span className={worn >= 3 ? 'on' : ''}>
        {worn >= 3 ? '✓' : '○'} 3 Teile: {set.three}
      </span>
      <span className="it-parts">
        {parts.map((p) => (
          <span key={p.id} className={owned(inv, p.id) ? '' : 'miss'}>
            <img src={itemImg(p)} alt="" />
            {owned(inv, p.id) ? p.name : '???'}
          </span>
        ))}
      </span>
    </div>
  )
}

// Item-Detail als Blatt: Werte, Set oder Trophäen-Wirkung, wer es trägt, Umhängen und Werkstatt.
export function ItemSheet({ id, onClose, forMonster, slot }: { id: string; onClose: () => void; forMonster?: string; slot?: Slot }) {
  useBack(onClose)
  const { inv, gear, monsters, monsterXp, onEquip, onUnequip, onCraft } = useItems()
  const item = itemById(id)
  const stars = inv.stars[id] ?? 0
  const wearer = wearerOf(gear, id)
  const copies = inv.copies[id] ?? 0
  const [choose, setChoose] = useState(false)
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet it-sheet" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <span className={`it-hero ${item.rarity}`}>
          <img src={itemImg(item)} alt="" />
        </span>
        <span className="it-head">
          <span className="it-tag" style={{ background: RARITY[item.rarity].color }}>
            {RARITY[item.rarity].name} · {SLOT_NAME[item.slot]}
          </span>
          <span className="it-starrow">{'★'.repeat(stars) + '☆'.repeat(MAX_STARS - stars)}</span>
        </span>
        <h2 className="it-name">{item.name}</h2>
        <StatLine item={item} stars={stars} />
        {item.set && <SetBox item={item} monster={forMonster ?? wearer} />}
        {item.effect && (
          <div className="it-set leg">
            <b>Trophäe</b>
            <span className="on">{item.text}</span>
          </div>
        )}
        {wearer && (
          <span className="it-worn">
            <img src={imgOf(monsterById(wearer), monsterXp[wearer] ?? 0)} alt="" style={{ background: backdrop(monsterById(wearer).element) }} />
            Getragen von {monsterById(wearer).stages[stageFor(monsterById(wearer), levelFor(monsterXp[wearer] ?? 0))].replace('­', '')}
          </span>
        )}
        <div className="it-btns">
          {forMonster && slot ? (
            wearer === forMonster ? (
              <button className="btn" onClick={() => (onUnequip(forMonster, slot), onClose())}>
                Ablegen
              </button>
            ) : (
              <button className="btn sun" onClick={() => (onEquip(forMonster, slot, id), onClose())}>
                Anlegen
              </button>
            )
          ) : (
            <button className="btn sun" onClick={() => setChoose(true)}>
              {wearer ? 'Umhängen' : 'Anlegen'}
            </button>
          )}
          {canScrap(inv, id) ? (
            <button className="btn" onClick={() => onCraft(id, 'zerlegt')}>
              Zerlegen: {FRUITS[SCRAP[item.rarity]].name}
            </button>
          ) : (
            <button className="btn" disabled={!canStar(inv, id)} onClick={() => onCraft(id, 'stern')}>
              ★ Verschmelzen
            </button>
          )}
        </div>
        <span className="bhint">
          {stars >= MAX_STARS
            ? copies > 1
              ? `${MAX_STARS} Sterne erreicht. Jedes weitere Duplikat lässt sich zerlegen.`
              : `${MAX_STARS} Sterne erreicht.`
            : copies > 1
              ? `Ein Duplikat gibt einen Stern: +10 % auf alle Werte.`
              : 'Verschmelzen braucht ein Duplikat. Jeder Stern gibt +10 % auf alle Werte.'}
        </span>
        {choose && (
          <MonsterChoice
            monsters={monsters}
            monsterXp={monsterXp}
            current={wearer}
            item={id}
            onPick={(m) => {
              onEquip(m, item.slot, id)
              setChoose(false)
              onClose()
            }}
            onClose={() => setChoose(false)}
          />
        )}
      </div>
    </div>
  )
}

function MonsterChoice({ monsters, monsterXp, current, item, onPick, onClose }: { monsters: Monster[]; monsterXp: Record<string, number>; current?: string; item: string; onPick: (id: string) => void; onClose: () => void }) {
  useBack(onClose)
  const { inv, gear } = useItems()
  const slot = itemById(item).slot
  const list = [...monsters].sort((a, b) => (monsterXp[b.id] ?? 0) - (monsterXp[a.id] ?? 0))
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <h3>An welches Monster?</h3>
        <div className="pickgrid">
          {list.map((m) => (
            <button key={m.id} className={`pk ${m.id === current ? 'off' : ''}`} disabled={m.id === current} onClick={() => onPick(m.id)}>
              <span className="pic" style={{ background: backdrop(m.element) }}>
                <img src={imgOf(m, monsterXp[m.id] ?? 0)} alt="" />
              </span>
              Lv {levelFor(monsterXp[m.id] ?? 0)}
              {m.id !== current && <Diff inv={inv} next={item} old={gear.find((g) => g.monster === m.id && g.slot === slot)?.item} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// Platz wählen: alle eigenen Items dieses Platzes, Filter Alle, Frei, Sets. Trägt es schon ein anderes Monster, wird es dort abgenommen.
export function SlotSheet({ monster, slot, onClose }: { monster: Monster; slot: Slot; onClose: () => void }) {
  useBack(onClose)
  const { inv, gear, monsterXp, onUnequip } = useItems()
  const [filter, setFilter] = useState<'alle' | 'frei' | 'sets'>('alle')
  const [detail, setDetail] = useState<string | null>(null)
  const name = monster.stages[stageFor(monster, levelFor(monsterXp[monster.id] ?? 0))].replace('­', '')
  const rank = { leg: 0, epi: 1, sel: 2, gew: 3 }
  const list = ITEMS.filter((i) => i.slot === slot && owned(inv, i.id))
    .filter((i) => (filter === 'frei' ? !wearerOf(gear, i.id) : filter === 'sets' ? !!i.set : true))
    .sort((a, b) => rank[a.rarity] - rank[b.rarity])
  const current = gear.find((g) => g.monster === monster.id && g.slot === slot)
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet tall" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <h3>
          {SLOT_NAME[slot]} für {name}
        </h3>
        <span className="chips">
          {(['alle', 'frei', 'sets'] as const).map((f) => (
            <button key={f} className={`chip-btn ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
              {f === 'alle' ? 'Alle' : f === 'frei' ? 'Frei' : 'Sets'}
            </button>
          ))}
        </span>
        <div className="it-list">
          {list.length === 0 && <span className="bhint">Noch kein {SLOT_NAME[slot]} gefunden. Items gibt es im Turm, bei Expeditionen, in der Arena und von Bossen.</span>}
          {list.map((i) => {
            const w = wearerOf(gear, i.id)
            return (
              <button key={i.id} className={`it-row ${i.rarity}${w === monster.id ? ' on' : ''}`} onClick={() => setDetail(i.id)}>
                <img src={itemImg(i)} alt="" />
                <span className="col">
                  <b>
                    {i.name} <Stars n={inv.stars[i.id] ?? 0} />
                  </b>
                  <small>
                    {(Object.entries(starred(i, inv.stars[i.id] ?? 0)) as [Stat, number][]).map(([k, v]) => statText(k, v)).join(' · ')}
                  </small>
                  {current && <Diff inv={inv} next={i.id} old={current.item} />}
                </span>
                {w && <span className="it-who">{w === monster.id ? 'trägt es' : `trägt ${monsterById(w).stages[stageFor(monsterById(w), levelFor(monsterXp[w] ?? 0))].replace('­', '')}`}</span>}
              </button>
            )
          })}
        </div>
        {current && (
          <button className="btn" onClick={() => (onUnequip(current.monster, current.slot), onClose())}>
            Ablegen
          </button>
        )}
        <span className="bhint">Trägt es schon ein anderes Monster, wird es dort abgenommen.</span>
        {detail && <ItemSheet id={detail} forMonster={monster.id} slot={slot} onClose={() => (setDetail(null), onClose())} />}
      </div>
    </div>
  )
}

// Ausrüstung im Steckbrief: drei Plätze, aktive Set-Boni und die fünf Werte (aufklappbar).
export function GearBox({ monster, openStats = false }: { monster: Monster; openStats?: boolean }) {
  const { inv, gear, monsterXp } = useItems()
  const [slot, setSlot] = useState<Slot | null>(null)
  const [open, setOpen] = useState(openStats)
  const xp = monsterXp[monster.id] ?? 0
  const g = gearOf(monster.id, gear, inv)
  const base = baseStats(levelFor(xp), elementsOf(monster, xp))
  const total = (k: Stat) => base[k] + (g.stats[k] ?? 0)
  const active = Object.entries(g.sets).filter(([, n]) => n! >= 2) as [keyof typeof SETS, number][]
  return (
    <div className="card gearbox">
      <h4>Ausrüstung</h4>
      <div className="gb-slots">
        {SLOTS.map((s) => {
          const worn = gear.find((x) => x.monster === monster.id && x.slot === s && owned(inv, x.item))
          const item = worn && itemById(worn.item)
          return (
            <button key={s} className={`gb-slot ${item ? item.rarity : 'empty'}`} onClick={() => setSlot(s)}>
              <span className="gb-pic">{item ? <img src={itemImg(item)} alt="" /> : '+'}</span>
              <small>{item ? item.name : SLOT_NAME[s]}</small>
            </button>
          )
        })}
      </div>
      {active.map(([id, n]) => (
        <span key={id} className="gb-set">
          <b>
            {SETS[id].name} {n}/3:
          </b>{' '}
          {n >= 3 ? `${SETS[id].two}, ${SETS[id].three}` : SETS[id].two}
        </span>
      ))}
      {g.items
        .filter((i) => i.effect)
        .map((i) => (
          <span key={i.id} className="gb-set leg">
            <b>{i.name}:</b> {i.text}
          </span>
        ))}
      <button className="gb-stats-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          LP {Math.round(total('lp'))} · Angriff {Math.round(total('atk'))} · Abwehr {Math.round(total('def'))}
        </span>
        <b>Werte {open ? '▴' : '▾'}</b>
      </button>
      {open && <StatsTable base={base} extra={g.stats} />}
      {slot && <SlotSheet monster={monster} slot={slot} onClose={() => setSlot(null)} />}
    </div>
  )
}

function StatsTable({ base, extra }: { base: Stats; extra: Partial<Stats> }) {
  const max: Stats = { lp: 400, atk: 90, def: 40, spd: 30, crit: 40 }
  return (
    <div className="gb-table">
      {(Object.keys(base) as Stat[]).map((k) => (
        <span key={k} className="gb-stat">
          <span>{STAT_NAME[k]}</span>
          <span className="gb-bar">
            <i style={{ width: `${Math.min(100, (base[k] / max[k]) * 100)}%` }} />
            <i className="plus" style={{ width: `${Math.min(100, ((extra[k] ?? 0) / max[k]) * 100)}%` }} />
          </span>
          <b>
            {fmt(Math.round((base[k] + (extra[k] ?? 0)) * 10) / 10)}
            {k === 'crit' ? ' %' : ''}
            {extra[k] ? ' ▲' : ''}
          </b>
        </span>
      ))}
      <small>Dunkel aus Level und Element, grün durch Items.</small>
    </div>
  )
}

// Beutel im Pedia: alle 58 Items, Filter nach Platz und Sets, unbekannte als Schatten.
export function ItemBag() {
  const { inv } = useItems()
  const [filter, setFilter] = useState<Slot | 'alle' | 'sets'>('alle')
  const [rar, setRar] = useState<Rarity | null>(null)
  const [states, setStates] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)
  const found = ITEMS.filter((i) => owned(inv, i.id) || (inv.found[i.id] ?? 0) > 0).length
  const rank = { leg: 0, epi: 1, sel: 2, gew: 3 }
  const list =
    filter === 'sets'
      ? SET_ORDER.flatMap((s) => ITEMS.filter((i) => i.set === s))
      : ITEMS.filter((i) => filter === 'alle' || i.slot === filter).sort((a, b) => Number(owned(inv, b.id)) - Number(owned(inv, a.id)) || rank[a.rarity] - rank[b.rarity])
  const shown = rar ? list.filter((i) => i.rarity === rar) : list
  return (
    <>
      <span className="chips">
        {(['alle', ...SLOTS, 'sets'] as const).map((f) => (
          <button key={f} className={`chip-btn ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
            {f === 'alle' ? 'Alle' : f === 'sets' ? 'Sets' : SLOT_NAME[f]}
          </button>
        ))}
      </span>
      <span className="chips rar">
        {(['gew', 'sel', 'epi', 'leg'] as Rarity[]).map((r) => (
          <button key={r} className={`chip-btn rar-${r} ${rar === r ? 'on' : ''}`} onClick={() => setRar(rar === r ? null : r)}>
            {RARITY[r].name}
          </button>
        ))}
      </span>
      <button className="card it-states" onClick={() => setStates(true)}>
        <span className="it-states-icons">
          {(Object.keys(STATES) as Status[]).map((k) => (
            <i key={k}>{STATUS_ICON[k]}</i>
          ))}
        </span>
        <b>Zustände im Kampf</b>
        <span className="it-states-more">ⓘ</span>
      </button>
      <div className="card it-count">
        <b>
          {found} von {ITEMS.length} gefunden
        </b>
        <span className="mini-bar">
          <span style={{ width: `${(found / ITEMS.length) * 100}%` }} />
        </span>
      </div>
      <div className="it-grid">
        {shown.map((i) => (
          <ItemTile key={i.id} item={i} onClick={() => setDetail(i.id)} />
        ))}
      </div>
      <span className="bhint">Farbiger Rand unten: Seltenheit · Bild oben links: wer es trägt · ×2: Duplikate für die Werkstatt</span>
      {detail && <ItemSheet id={detail} onClose={() => setDetail(null)} />}
      {states && <StatesSheet onClose={() => setStates(false)} />}
    </>
  )
}

// Alle Zustände des Kampfs auf einen Blick (Werte wie in combat.ts).
const STATES: Record<Status, { name: string; text: string }> = {
  brand: { name: 'Brand', text: '3 Züge lang Schaden zu Beginn jedes Zugs, 40 % vom Angriff dessen, der ihn gesetzt hat. Kommt von Feuer-Attacken und dem Grillmeister-Set.' },
  gift: { name: 'Gift', text: 'Stapelt sich bis zu 3-mal. 3 Züge lang je Stapel 25 % vom Angriff des Verursachers. Kommt von Natur-Attacken und dem Kompost-Set.' },
  langsam: { name: 'Langsam', text: 'Die Zugleiste füllt sich 2 Züge lang 30 % langsamer, das Monster ist seltener dran. Kommt von Luft-Attacken.' },
  blind: { name: 'Geblendet', text: 'Der nächste Angriff geht mit 50 % Chance daneben. Kommt von Licht-Attacken und dem Polierglanz-Set.' },
  schild: { name: 'Schild', text: 'Fängt Schaden ab, bis er aufgebraucht ist. Kommt vom Schild-Trank, dem Seifenblasen-Set und von Wasser-Elite im Turm.' },
  fest: { name: 'Festgeklebt', text: 'Das Monster verliert seinen nächsten Zug. Kommt von einer seltenen Boss-Trophäe.' },
}
function StatesSheet({ onClose }: { onClose: () => void }) {
  useBack(onClose)
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <h3>Zustände im Kampf</h3>
        <div className="states-list">
          {(Object.keys(STATES) as Status[]).map((k) => (
            <div key={k} className="states-row">
              <i>{STATUS_ICON[k]}</i>
              <span>
                <b>{STATES[k].name}</b>
                <small>{STATES[k].text}</small>
              </span>
            </div>
          ))}
        </div>
        <span className="bhint">Im Kampf steht ein Zustand kurz groß über dem Monster, danach zeigt ein Symbol am Monster, dass er noch wirkt.</span>
      </div>
    </div>
  )
}

// Element-Box im Steckbrief: wen es schlägt, von wem es geschlagen wird, und das Werte-Profil.
const PROFILE_TEXT: Record<MonsterElement, string> = { wasser: '+20 % LP', feuer: '+20 % Angriff', natur: '+20 % Abwehr', luft: '+20 % Tempo', licht: '+20 % Krit', ohne: '+20 % LP' }
export function ElementBox({ elements }: { elements: MonsterElement[] }) {
  const [open, setOpen] = useState(false)
  const real = elements.filter((e): e is Element => e !== 'ohne')
  const strong = real.map((e) => ELEMENTS[BEATS[e]].name)
  const weak = real.map((e) => ELEMENTS[beatenBy(e)].name)
  return (
    <div className="card elbox">
      <span className="elbox-head">
        <h4>
          {elements.map((e) => (
            <ElementIcon key={e} element={e} size={18} />
          ))}
          {elements.map((e) => ELEMENTS[e].name).join(' + ')}
        </h4>
        <button className="chip-btn" onClick={() => setOpen(true)}>
          ⓘ Element-Kreis
        </button>
      </span>
      {real.length ? (
        <span className="elbox-adv">
          <span className="up">▲ stark gegen {strong.join(', ')}</span> · <span className="down">▼ schwach gegen {weak.join(', ')}</span>
        </span>
      ) : (
        <span className="elbox-adv">Ohne Element: kein Vorteil und kein Nachteil.</span>
      )}
      <small>
        Profil: {elements.map((e) => PROFILE_TEXT[e]).join(', ')}
        {elements.length > 1 ? ' (je zur Hälfte)' : ''}
      </small>
      {open && <CircleSheet lead={elements} onClose={() => setOpen(false)} />}
    </div>
  )
}

function CircleSheet({ lead, onClose }: { lead: MonsterElement[]; onClose: () => void }) {
  useBack(onClose)
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <h3>Element-Kreis</h3>
        <span className="circle-center">
          <ElementCircle lead={lead} size={180} />
        </span>
        <span className="bhint">Pfeil heißt „schlägt“: Wasser schlägt Feuer, Feuer Natur, Natur Luft, Luft Licht und Licht Wasser. Im Vorteil macht ein Monster 25 % mehr Schaden, im Nachteil 20 % weniger. Ohne Element gibt es weder Vorteil noch Nachteil.</span>
      </div>
    </div>
  )
}

import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { LEADS, LEAD_GROUPS, LEAD_STATS, toLeadPuzzle } from '../../content/leads'
import { LEARNED_DAYS, getWorkshop, myLostLeads } from '../../data/workshop'
import { getFinishes } from '../../data/finishes'
import { explainError } from '../../engine/commentary'
import { sanToFigurine } from '../../engine/game'
import type { LostLead } from '../../engine/lostLeads'
import { SESSION, SeriesCard, Session } from './Session'
import { LEAD_LABELS, type TrainerItem } from './Trainer'

const leadItems: TrainerItem[] = LEADS.map((p) => {
  const z = toLeadPuzzle(p)
  return {
    id: `v:${p.id}`,
    fen: p.fen,
    color: z.color,
    title: p.title,
    context: 'De una partida tuya en la que ibas ganando.',
    prev: z.prev,
    best: { uci: z.uci, san: z.san },
    alt: z.alt,
    bestCp: p.bestCp,
    usual: [p.played],
    refute: p.refute.length > 0 ? `Lo que seguía: ${p.refute.map(sanToFigurine).join(' ')}` : 'Terminó ahí: rey ahogado, tablas.',
    why: p.why,
    play: `/ganadas/jugar/${p.id}`,
  }
})

function mineItem(l: LostLead): TrainerItem {
  const e = l.error
  return {
    id: `vm:${l.gameId}:${e.ply}`,
    fen: e.fenBefore,
    color: l.color,
    title: `Jugada ${Math.floor(e.ply / 2) + 1} de una partida tuya`,
    context: 'Ibas ganando con claridad y esta jugada soltó la ventaja.',
    prev: e.prevUci ? { from: e.prevUci.slice(0, 2), to: e.prevUci.slice(2, 4) } : null,
    best: { uci: e.bestUci, san: e.bestSan },
    alt: [],
    bestCp: l.before,
    usual: [e.san],
    why: explainError(e, { onBoard: false }),
    link: { to: `/partidas/${encodeURIComponent(l.gameId)}?ply=${e.ply}`, label: 'Ver la partida' },
    play: `/ganadas/partida/${encodeURIComponent(l.gameId)}/${e.ply}`,
  }
}

/** Cerrar partidas ganadas: posiciones propias con ventaja y las cuatro preguntas para no soltarla. */
export function Winning() {
  const [params, setParams] = useSearchParams()
  const set = params.get('serie')
  const progress = useLiveQuery(() => getWorkshop(), [])
  const mine = useLiveQuery(() => myLostLeads(), [])
  const finishes = useLiveQuery(() => getFinishes(), [])
  const mineItems = useMemo(() => (mine?.items ?? []).map(mineItem), [mine])

  if (!progress || !mine || !finishes) return <p className="text-muted">Cargando…</p>

  const items = set === 'mias' ? mineItems : set === 'todos' ? leadItems : set ? leadItems.filter((_, i) => LEADS[i]!.group === set) : []
  if (set && items.length > 0) return <Session key={set} items={items} progress={progress} labels={LEAD_LABELS} back="Cerrar partidas ganadas" onExit={() => setParams({})} />

  const done = LEADS.filter((p) => finishes[`v:${p.id}`]).length
  const nextPlay = LEADS.find((p) => !finishes[`v:${p.id}`]) ?? LEADS[0]!

  return (
    <div className="flex flex-col gap-4">
      <header>
        <Link to="/aprender" className="back-link">
          ← Aprender
        </Link>
        <h1 className="text-2xl font-bold">Cerrar partidas ganadas</h1>
        <p className="text-sm text-muted">Posiciones tuyas con ventaja. No hace falta una jugada brillante: alcanza con no soltarla.</p>
      </header>

      <button type="button" className="btn-primary min-h-14 text-base" onClick={() => setParams({ serie: 'todos' })}>
        Practicar {SESSION} posiciones
      </button>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Cuatro preguntas cuando vas ganando</h2>
        {LEAD_GROUPS.map((g) => (
          <SeriesCard key={g.id} title={g.title} text={g.text} items={leadItems.filter((_, i) => LEADS[i]!.group === g.id)} progress={progress} onOpen={() => setParams({ serie: g.id })} />
        ))}
      </section>

      <section className="flex flex-col gap-2 rounded-xl bg-surface p-4">
        <h2 className="flex items-baseline justify-between gap-2 font-semibold">
          Rematalas contra la app
          <span className="shrink-0 text-xs font-normal text-muted tabular-nums">
            {done}/{LEADS.length} ganadas
          </span>
        </h2>
        <p className="text-sm text-muted">Seguís la posición hasta el mate. Si soltás la ventaja, te aviso y podés volver a esa jugada.</p>
        <Link to={`/ganadas/jugar/${nextPlay.id}`} className="btn flex items-center justify-center">
          Jugar la siguiente
        </Link>
      </section>

      <section className="flex flex-col gap-2 rounded-xl bg-surface p-4">
        <h2 className="font-semibold">De las partidas que importaste</h2>
        {mineItems.length > 0 ? (
          <>
            <p className="text-sm text-muted">
              {mineItems.length} {mineItems.length === 1 ? 'ventaja que se escapó' : 'ventajas que se escaparon'} en {mine.analyzed} {mine.analyzed === 1 ? 'partida analizada' : 'partidas analizadas'}.
            </p>
            <button type="button" className="btn" onClick={() => setParams({ serie: 'mias' })}>
              Practicar las tuyas
            </button>
          </>
        ) : (
          <p className="text-sm text-muted">
            {mine.analyzed > 0 ? 'En las partidas analizadas no soltaste ninguna ventaja clara.' : 'Cuando analices partidas, acá aparecen las ventajas que se te escaparon.'}
          </p>
        )}
        {(mine.pending > 0 || mine.analyzed === 0) && (
          <Link to="/partidas" className="btn flex items-center justify-center">
            {mine.pending > 0 ? `Analizar las que faltan (${mine.pending})` : 'Ir a Partidas'}
          </Link>
        )}
      </section>

      <details className="rounded-xl bg-surface p-4 text-sm">
        <summary className="cursor-pointer font-semibold">De dónde sale esto</summary>
        <div className="mt-2 flex flex-col gap-2">
          {LEAD_STATS.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <p className="text-muted">Una posición queda aprendida cuando la acertás a la primera en {LEARNED_DAYS} días distintos.</p>
        </div>
      </details>
    </div>
  )
}

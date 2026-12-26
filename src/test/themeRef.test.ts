// Herramienta (opt-in): la referencia de «Qué te cuesta más» a partir de las salidas de openingErrors.test.ts (OE_PLIES=0, OE_DEPTH=14).
// REF_IN=a.json,b.json REF_OUT=src/content/themeRef.json npx vitest run src/test/themeRef.test.ts
import { it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import type { MoveError } from '../engine/analysis'
import { tally, THEME_IDS, themeStats } from '../engine/themes'

interface Raw { end: number; errors: (MoveError & { pv: string[]; bestPv: string[] })[] }

it.runIf(process.env.REF_IN)('referencia por situación', () => {
  const games = process.env.REF_IN!.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Raw[])
  const s = themeStats(games.map((g) => tally(g.errors.map((e) => ({ error: e, bestPv: e.bestPv, reply: e.pv[0] ?? null })))))
  const r = (x: number) => Math.round(x * 1000) / 1000
  const themes = Object.fromEntries(THEME_IDS.map((t) => [t, { perGame: r(s[t].perGame), variance: r(s[t].variance), cost: r(s[t].cost) }]))
  writeFileSync(process.env.REF_OUT!, `${JSON.stringify({ games: games.length, until: Math.max(...games.map((g) => g.end)) * 1000, themes }, null, 2)}\n`)
}, 300_000)

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Band, Dashboard, Pending } from '../types'

// The facts of this session's held sefer, as `bin/tulpar statusline --json` prints them
// (nothing when the session holds none). Refreshed off the render path; the render reads it.
const band = atom({ plugin: 'tulpar', key: 'band' } as const, null)

const REFRESH_MS = 10_000
const RUN_TIMEOUT_MS = 5_000

const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0

const DASH_URL = /^http:\/\/127\.0\.0\.1:\d{1,5}$/
// The problem text names the store's config file, so its length follows the store path: 1500
// leaves room for the longest path macOS allows (1024 characters) and still bounds the value.
const DASH_PROBLEM_MAX = 1500

// The dashboard field: only the local address (a port in range) or a bounded plain-text problem
// is kept; anything else is dropped, and the band is drawn without it.
const parseDashboard = (v: unknown): Dashboard | undefined => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined
  const o = v as Record<string, unknown>
  const keys = Object.keys(o)
  if (keys.length !== 1) return undefined
  if (keys[0] === 'url') {
    const u = o.url
    if (typeof u !== 'string' || !DASH_URL.test(u)) return undefined
    return Number(u.slice(u.lastIndexOf(':') + 1)) <= 65535 ? { url: u } : undefined
  }
  if (keys[0] === 'problem') {
    const t = o.problem
    // eslint-disable-next-line no-control-regex
    if (typeof t !== 'string' || t.trim() === '' || t.length > DASH_PROBLEM_MAX || /[\u0000-\u001f\u007f-\u009f]/.test(t)) return undefined
    return { problem: t }
  }
  return undefined
}

// Anything off-shape reads as "no band": the row is only ever drawn from a value this accepts.
const parse = (text: string): Band | Pending | null => {
  const v: unknown = JSON.parse(text)
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  const keys = Object.keys(o)
  if (keys.length === 1 && keys[0] === 'upgrade_pending') return o.upgrade_pending === true ? { upgrade_pending: true } : null
  if (typeof o.sefer !== 'string' || typeof o.title !== 'string' || typeof o.status !== 'string') return null
  if (!isCount(o.owner) || !isCount(o.orch) || !isCount(o.running) || !isCount(o.claims)) return null
  const dashboard = parseDashboard(o.dashboard)
  return {
    sefer: o.sefer,
    title: o.title,
    status: o.status,
    owner: o.owner,
    orch: o.orch,
    running: o.running,
    oldest_role: typeof o.oldest_role === 'string' ? o.oldest_role : null,
    oldest_age_min: isCount(o.oldest_age_min) ? o.oldest_age_min : null,
    claims: o.claims,
    attention: o.attention === true,
    reasons: Array.isArray(o.reasons) ? o.reasons.filter((r): r is string => typeof r === 'string') : [],
    hook_warning: typeof o.hook_warning === 'string' && o.hook_warning !== '' ? o.hook_warning : null,
    ...(dashboard !== undefined ? { dashboard } : {}),
  }
}

// Terminal cells a text takes: East-Asian wide characters and emoji count 2, combining marks
// and joiners 0.
const WIDE: Array<[number, number]> = [
  [0x1100, 0x115f], [0x231a, 0x231b], [0x23e9, 0x23ec], [0x23f0, 0x23f0], [0x23f3, 0x23f3],
  [0x25fd, 0x25fe], [0x2614, 0x2615], [0x2648, 0x2653], [0x267f, 0x267f], [0x2693, 0x2693],
  [0x26a1, 0x26a1], [0x26aa, 0x26ab], [0x26bd, 0x26be], [0x26c4, 0x26c5], [0x26ce, 0x26ce],
  [0x26d4, 0x26d4], [0x26ea, 0x26ea], [0x26f2, 0x26f3], [0x26f5, 0x26f5], [0x26fa, 0x26fa],
  [0x26fd, 0x26fd], [0x2705, 0x2705], [0x270a, 0x270b], [0x2728, 0x2728], [0x274c, 0x274c],
  [0x274e, 0x274e], [0x2753, 0x2755], [0x2757, 0x2757], [0x2795, 0x2797], [0x27b0, 0x27b0],
  [0x27bf, 0x27bf], [0x2b1b, 0x2b1c], [0x2b50, 0x2b50], [0x2b55, 0x2b55], [0x2e80, 0x303e],
  [0x3041, 0x33ff], [0x3400, 0x4dbf], [0x4e00, 0xa4cf], [0xa960, 0xa97f], [0xac00, 0xd7a3],
  [0xf900, 0xfaff], [0xfe30, 0xfe6f], [0xff00, 0xff60], [0xffe0, 0xffe6], [0x1f004, 0x1f004],
  [0x1f0cf, 0x1f0cf], [0x1f18e, 0x1f18e], [0x1f191, 0x1f19a], [0x1f200, 0x1f64f],
  [0x1f680, 0x1f6ff], [0x1f7e0, 0x1f7eb], [0x1f90c, 0x1faff], [0x20000, 0x3fffd],
]

const ZERO = (c: number): boolean =>
  (c >= 0x300 && c <= 0x36f) || (c >= 0x200b && c <= 0x200f) || (c >= 0xfe00 && c <= 0xfe0f) ||
  (c >= 0x20d0 && c <= 0x20ff) || (c >= 0x1f3fb && c <= 0x1f3ff) || c < 0x20 || (c >= 0x7f && c < 0xa0)

const cellsOf = (c: number): number => {
  if (ZERO(c)) return 0
  for (const [lo, hi] of WIDE) if (c >= lo && c <= hi) return 2
  return 1
}

// Pessimistic on purpose, so a row never overflows on any terminal: every scalar counts on its
// own (a ZWJ family is as wide as its parts, as older terminals draw it; a regional-indicator
// pair is 2 for the pair), and a character followed by U+FE0F counts 2 (emoji presentation).
const cells = (t: string): number => {
  const cs = Array.from(t, ch => ch.codePointAt(0) as number)
  let n = 0
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i] as number
    const w = cellsOf(c)
    n += cs[i + 1] === 0xfe0f && !ZERO(c) ? Math.max(w, 2) : w
  }
  return n
}

const pieces = (t: string): string[] => {
  const S = (Intl as { Segmenter?: new (l?: string, o?: object) => { segment(s: string): Iterable<{ segment: string }> } })
    .Segmenter
  if (S) return Array.from(new S(undefined, { granularity: 'grapheme' }).segment(t), x => x.segment)
  return Array.from(t)
}

// A piece is measured like any text, so the cut never counts less than the fit does.
const pieceCells = (g: string): number => cells(g)

// The first part of `t` that, with an ellipsis, takes at most `room` cells; null if none fits.
const truncate = (t: string, room: number): string | null => {
  if (room < 2) return null
  let out = ''
  let w = 0
  for (const g of pieces(t)) {
    const gw = pieceCells(g)
    if (w + gw > room - 1) break
    out += g
    w += gw
  }
  return out === '' ? null : `${out}…`
}

// Why the `!` is lit, when the cause is not visible in the row itself: a waiting_owner sefer
// with no blocking owner decision pending (a leftover; new ones clear themselves), which
// `tulpar sefer resume` clears.
const REASON = 'waiting_owner, nothing pending — tulpar sefer resume'
const REASON_SHORT = 'stuck: sefer resume'

// The session runs hooks older than the CLI (`hook_warning` is set): a short highlighted segment,
// its full sentence stays in the status block.
const WARN = 'stale hooks: /reload-plugins'
const WARN_SHORT = 'stale hooks'

// The dashboard segment: its address, or "dashboard: " and the problem cut to a short text.
const DASH_PROBLEM_CELLS = 60
const DASH_SHORT = 'dashboard problem'

const dashText = (d: Dashboard | undefined): string | null => {
  if (d === undefined) return null
  if ('url' in d) return d.url
  const t = d.problem.replace(/\s+/g, ' ').trim()
  const cut = cells(t) <= DASH_PROBLEM_CELLS ? t : truncate(t, DASH_PROBLEM_CELLS)
  return cut === null ? DASH_SHORT : `dashboard: ${cut}`
}

type Plan = {
  title: string | null
  status: boolean
  orch: boolean
  claims: boolean
  running: string | null
  reason: string | null
  warn: string | null
  dash: string | null
}

// What of the row fits `width` cells (null: no width known, draw everything). Dropped in this
// order: the dashboard address, claims, orch, the dashboard problem's long wording, the reason's long wording, the stale-hooks wording, status, title (cut with an
// ellipsis first), the running detail, the running count, the dashboard problem, the stale-hooks segment, the reason. The badge, the attention mark, the sefer id and the owner count stay.
const fit = (b: Band, width: number | null): Plan => {
  const title = b.title.replace(/\s+/g, ' ').trim()
  const detail =
    b.oldest_role !== null
      ? ` (${b.oldest_role}${b.oldest_age_min !== null ? ` ${b.oldest_age_min}m` : ''}${b.running > 1 ? ` +${b.running - 1}` : ''})`
      : ''
  const plan: Plan = {
    title: title === '' ? null : title,
    status: true,
    orch: b.orch > 0,
    claims: b.claims > 0,
    running: b.running > 0 ? `${b.running} running${detail}` : null,
    reason: b.attention && (b.reasons ?? []).includes('waiting_owner_no_decision') ? REASON : null,
    warn: b.hook_warning ? WARN : null,
    dash: dashText(b.dashboard),
  }
  if (width === null) return plan

  const SEP = 3
  const limit = width - 1 // one cell of margin: terminals disagree on some widths
  const total = (): number => {
    let n = 8 + 1 + (b.attention ? 3 + 1 : 0) + cells(b.sefer) + 1 // badge, gap, mark, id, end pad
    if (plan.title !== null) n += 1 + cells(plan.title)
    if (plan.status) n += SEP + cells(b.status)
    if (b.owner > 0) n += SEP + cells(`${b.owner} owner`)
    if (plan.orch) n += SEP + cells(`${b.orch} orch`)
    if (plan.running !== null) n += SEP + cells(plan.running)
    if (plan.claims) n += SEP + cells(`${b.claims} ${b.claims === 1 ? 'claim' : 'claims'}`)
    if (plan.reason !== null) n += SEP + cells(plan.reason)
    if (plan.dash !== null) n += SEP + cells(plan.dash)
    if (plan.warn !== null) n += SEP + 2 + cells(plan.warn) // padded by one space each side
    return n
  }

  if (total() <= limit) return plan
  if (b.dashboard !== undefined && 'url' in b.dashboard) plan.dash = null // the address goes first
  if (total() <= limit) return plan
  plan.claims = false
  if (total() <= limit) return plan
  plan.orch = false
  if (total() <= limit) return plan
  if (plan.dash !== null) plan.dash = DASH_SHORT
  if (total() <= limit) return plan
  if (plan.reason !== null) plan.reason = REASON_SHORT
  if (total() <= limit) return plan
  if (plan.warn !== null) plan.warn = WARN_SHORT
  if (total() <= limit) return plan
  plan.status = false
  if (total() <= limit) return plan
  if (plan.title !== null) {
    const full = plan.title
    plan.title = null
    const room = limit - total() - 1 // what is left for the title after its leading space
    const cut = truncate(full, room)
    if (cut !== null) {
      plan.title = cut
      return plan
    }
  }
  if (total() <= limit) return plan
  plan.running = b.running > 0 ? `${b.running} running` : null
  if (total() <= limit) return plan
  plan.running = null
  if (total() <= limit) return plan
  plan.dash = null
  if (total() <= limit) return plan
  plan.warn = null
  if (total() <= limit) return plan
  plan.reason = null
  return plan
}

const HINT = 'store upgrade pending — run any /tulpar: command'
const HINT_SHORT = 'store upgrade pending'

// The one dim line shown while the store waits for its upgrade: the longest wording that fits
// next to the badge (null: only the badge).
const hintFor = (width: number | null): string | null => {
  if (width === null) return HINT
  const room = width - 1 - (8 + 1) - 1 // margin, badge, gap, end pad
  if (cells(HINT) <= room) return HINT
  if (cells(HINT_SHORT) <= room) return HINT_SHORT
  return truncate(HINT_SHORT, room)
}

let busy = false
let timerOn = false

async function refresh($: EngineInterface): Promise<void> {
  if (busy) return
  busy = true
  let fresh: Band | Pending | null = null
  try {
    const sessionId = await $.session.id()
    const env = await $.process.hookEnv()
    const root = env.CLAUDE_PLUGIN_ROOT
    if (root) {
      const out = await $.process.run([`${root}/bin/tulpar`, 'statusline', '--json'], {
        env,
        stdin: JSON.stringify({ session_id: sessionId }),
        timeoutMs: RUN_TIMEOUT_MS,
      })
      if (out.exitCode === 0 && out.stdout.trim() !== '') fresh = parse(out.stdout)
    }
  } catch {
    fresh = null
  }
  try {
    await update($, band, () => fresh)
  } catch {
    // nothing to do: the row keeps its last value
  } finally {
    busy = false
  }
}

function start($: EngineInterface): void {
  void refresh($)
  if (timerOn) return
  try {
    $.clock.every(REFRESH_MS, () => {
      void refresh($)
    })
    timerOn = true
  } catch {
    // no timer: session.start and turn.complete still refresh
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    start($)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    void refresh($)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    try {
      if (e.props.hasSurvey) return next(e)
      const b = await read($, band)
      if (b === null) return next(e)

      const { Box, Text } = $.ui.resolve(e)
      const sep = <Text dimColor> · </Text>
      const cols = e.props.bodyColumns
      const width = typeof cols === 'number' && Number.isFinite(cols) && cols > 0 ? cols : null

      if ('upgrade_pending' in b) {
        const hint = hintFor(width)
        return (
          <Box backgroundColor="#1e2a36">
            <Text bold color="black" backgroundColor="cyan">
              {' tulpar '}
            </Text>
            <Text> </Text>
            {hint !== null ? <Text dimColor>{hint}</Text> : null}
            <Text> </Text>
          </Box>
        )
      }

      const p = fit(b, width)

      return (
        <Box backgroundColor="#1e2a36">
          <Text bold color="black" backgroundColor="cyan">
            {' tulpar '}
          </Text>
          <Text> </Text>
          {b.attention ? (
            <Text bold color="white" backgroundColor="red">
              {' ! '}
            </Text>
          ) : null}
          {b.attention ? <Text> </Text> : null}
          <Text bold color="cyan">
            {b.sefer}
          </Text>
          {p.title !== null ? (
            <Text bold color="white">
              {` ${p.title}`}
            </Text>
          ) : null}
          {p.status ? sep : null}
          {p.status ? <Text color="green">{b.status}</Text> : null}
          {b.owner > 0 ? sep : null}
          {b.owner > 0 ? (
            <Text bold color="red">
              {`${b.owner} owner`}
            </Text>
          ) : null}
          {p.orch && b.orch > 0 ? sep : null}
          {p.orch && b.orch > 0 ? <Text color="yellow">{`${b.orch} orch`}</Text> : null}
          {p.running !== null ? sep : null}
          {p.running !== null ? <Text color="yellow">{p.running}</Text> : null}
          {p.claims && b.claims > 0 ? sep : null}
          {p.claims && b.claims > 0 ? (
            <Text color="magenta">{`${b.claims} ${b.claims === 1 ? 'claim' : 'claims'}`}</Text>
          ) : null}
          {p.dash !== null ? sep : null}
          {p.dash !== null ? (
            <Text color={b.dashboard !== undefined && 'problem' in b.dashboard ? 'red' : 'cyan'}>{p.dash}</Text>
          ) : null}
          {p.reason !== null ? sep : null}
          {p.reason !== null ? <Text color="red">{p.reason}</Text> : null}
          {p.warn !== null ? sep : null}
          {p.warn !== null ? (
            <Text bold color="black" backgroundColor="yellow">
              {` ${p.warn} `}
            </Text>
          ) : null}
          <Text> </Text>
        </Box>
      )
    } catch {
      return next(e)
    }
  })
}

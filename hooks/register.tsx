import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Band } from '../types'

// The facts of this session's held sefer, as `bin/tulpar statusline --json` prints them
// (nothing when the session holds none). Refreshed off the render path; the render reads it.
const band = atom({ plugin: 'tulpar', key: 'band' } as const, null)

const REFRESH_MS = 10_000
const RUN_TIMEOUT_MS = 5_000

const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0

// Anything off-shape reads as "no band": the row is only ever drawn from a value this accepts.
const parse = (text: string): Band | null => {
  const v: unknown = JSON.parse(text)
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  if (typeof o.sefer !== 'string' || typeof o.title !== 'string' || typeof o.status !== 'string') return null
  if (!isCount(o.owner) || !isCount(o.orch) || !isCount(o.running) || !isCount(o.claims)) return null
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
  }
}

let busy = false
let timerOn = false

async function refresh($: EngineInterface): Promise<void> {
  if (busy) return
  busy = true
  let fresh: Band | null = null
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
      const running =
        b.running > 0
          ? `${b.running} running` +
            (b.oldest_role !== null
              ? ` (${b.oldest_role}${b.oldest_age_min !== null ? ` ${b.oldest_age_min}m` : ''}${b.running > 1 ? ` +${b.running - 1}` : ''})`
              : '')
          : null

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
          <Text bold color="white">
            {` ${b.title}`}
          </Text>
          {sep}
          <Text color="green">{b.status}</Text>
          {b.owner > 0 ? sep : null}
          {b.owner > 0 ? (
            <Text bold color="red">
              {`${b.owner} owner`}
            </Text>
          ) : null}
          {b.orch > 0 ? sep : null}
          {b.orch > 0 ? <Text color="yellow">{`${b.orch} orch`}</Text> : null}
          {running !== null ? sep : null}
          {running !== null ? <Text color="yellow">{running}</Text> : null}
          {b.claims > 0 ? sep : null}
          {b.claims > 0 ? <Text color="magenta">{`${b.claims} ${b.claims === 1 ? 'claim' : 'claims'}`}</Text> : null}
          <Text> </Text>
        </Box>
      )
    } catch {
      return next(e)
    }
  })
}

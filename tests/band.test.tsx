import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'tulpar',
  surface: 'terminal',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 3,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 3 },
    view: {},
  },
} as const

const FACTS = {
  sefer: 'S-3',
  title: 'Band demo',
  status: 'active',
  owner: 2,
  orch: 1,
  running: 3,
  oldest_role: 'implement',
  oldest_age_min: 4,
  claims: 1,
  attention: true,
}

test('a held sefer draws one row with its facts', async ($, on) => {
  on('state.get', () => ({ value: { value: FACTS, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND })
  expect(await ui.find({ type: 'Text', text: /S-3/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /2 owner/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /3 running \(implement 4m \+2\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /1 claim/ })).toBeDefined()
  await ui.unmount()
})

test('no facts draws no row', async ($, on) => {
  on('state.get', () => ({ value: { value: null, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND })
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  await ui.unmount()
})

test('a survey holds the band: nothing drawn', async ($, on) => {
  on('state.get', () => ({ value: { value: FACTS, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true } })
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  await ui.unmount()
})

const at = (bodyColumns: number) => ({ ...BAND, props: { ...BAND.props, bodyColumns } })

test('a wide terminal keeps every segment', async ($, on) => {
  on('state.get', () => ({ value: { value: FACTS, version: 1 } }))

  const ui = await $.ui.mount(at(120))
  for (const re of [/Band demo/, /active/, /2 owner/, /1 orch/, /3 running \(implement 4m \+2\)/, /1 claim/]) {
    expect(await ui.find({ type: 'Text', text: re })).toBeDefined()
  }
  await ui.unmount()
})

test('a medium terminal drops claims and orch first', async ($, on) => {
  on('state.get', () => ({ value: { value: FACTS, version: 1 } }))

  const ui = await $.ui.mount(at(80))
  expect(await ui.find({ type: 'Text', text: /Band demo/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /active/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /3 running \(implement 4m \+2\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /claim/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /orch/ })).toBeUndefined()
  await ui.unmount()
})

test('a narrow terminal cuts the title, then the running detail, never the core', async ($, on) => {
  on('state.get', () => ({ value: { value: FACTS, version: 1 } }))

  const cut = await $.ui.mount(at(61))
  expect(await cut.find({ type: 'Text', text: /B…/ })).toBeDefined()
  expect(await cut.find({ type: 'Text', text: /Band demo/ })).toBeUndefined()
  expect(await cut.find({ type: 'Text', text: /active/ })).toBeUndefined()
  await cut.unmount()

  const tight = await $.ui.mount(at(40))
  expect(await tight.find({ type: 'Text', text: /Band|…/ })).toBeUndefined()
  expect(await tight.find({ type: 'Text', text: /^3 running$/ })).toBeDefined()
  expect(await tight.find({ type: 'Text', text: /implement/ })).toBeUndefined()
  for (const re of [/tulpar/, /!/, /S-3/, /2 owner/]) {
    expect(await tight.find({ type: 'Text', text: re })).toBeDefined()
  }
  await tight.unmount()

  const least = await $.ui.mount(at(10))
  for (const re of [/tulpar/, /!/, /S-3/, /2 owner/]) {
    expect(await least.find({ type: 'Text', text: re })).toBeDefined()
  }
  expect(await least.find({ type: 'Text', text: /running/ })).toBeUndefined()
  await least.unmount()
})

test('wide characters and emoji count two cells when the title is cut', async ($, on) => {
  let title = ''
  on('state.get', () => ({ value: { value: { ...FACTS, title }, version: 1 } }))

  title = '日本語日本語'
  const cjk = await $.ui.mount(at(67))
  expect(await cjk.find({ type: 'Text', text: / 日本語…$/ })).toBeDefined()
  await cjk.unmount()

  title = '🚀🚀🚀🚀🚀🚀'
  const emoji = await $.ui.mount(at(65))
  expect(await emoji.find({ type: 'Text', text: / 🚀🚀…$/ })).toBeDefined()
  await emoji.unmount()

  title = 'İstanbul çalışması şğü'
  const turkish = await $.ui.mount(at(120))
  expect(await turkish.find({ type: 'Text', text: /İstanbul çalışması şğü/ })).toBeDefined()
  await turkish.unmount()
})

// Row width: the summed cell width of everything drawn never passes bodyColumns while the
// must-keep segments fit. Measured independently of the plugin, and pessimistically per
// scalar as well as per grapheme, since terminals differ on ZWJ sequences.
const SEG = new (Intl as any).Segmenter(undefined, { granularity: 'grapheme' })
const wideScalar = (c: number) =>
  (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf && c !== 0x303f) || (c >= 0xac00 && c <= 0xd7a3) ||
  (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) ||
  (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x20000 && c <= 0x3fffd)
const gWidth = (g: string): number => {
  if (/^[\p{M}\p{Cc}\p{Cf}]*$/u.test(g)) return 0
  if (/\p{Emoji_Presentation}/u.test(g) || g.includes('️') || /\p{Regional_Indicator}/u.test(g)) return 2
  for (const ch of g) if (wideScalar(ch.codePointAt(0)!)) return 2
  return 1
}
const graphemeWidth = (s: string) => {
  let n = 0
  for (const { segment } of SEG.segment(s)) n += gWidth(segment)
  return n
}
const scalarWidth = (s: string) => {
  let n = 0
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    if (/[\p{M}\p{Cc}\p{Cf}]/u.test(ch) || (c >= 0xfe00 && c <= 0xfe0f) || (c >= 0x1f3fb && c <= 0x1f3ff)) continue
    if (/\p{Regional_Indicator}/u.test(ch)) { n += 1; continue } // a flag is 2 for the pair
    n += /\p{Emoji_Presentation}/u.test(ch) || wideScalar(c) ? 2 : 1
  }
  return n
}

const TITLES = [
  'Band demo',
  'İstanbul çalışması şğüİıÖÇ ılık İĞDIR',
  '🚀🚀🚀🚀🚀🚀 roket',
  '日本語の長いタイトル中文標題한국어제목',
  '👨‍👩‍👧‍👦 aile 👩🏽‍💻 kod 🏳️‍🌈',
  '🇹🇷🇯🇵🇺🇸 bayraklar',
  '❤️☀️✔️ kalp güneş',
  'a\\x1B[31mred\\u202E escaped',
  'x'.repeat(200),
]

// One test per title and attention value: each sweeps every width 20..140 (about 120 mounts,
// well inside the 5000 ms limit), where one test over all the titles (about 1,000 mounts) timed
// out. The same widths, titles and checks as before, only spread over separate tests.
for (const attention of [true, false]) {
  for (const [n, title] of TITLES.entries()) {
    test(`the drawn row never passes the width, widths 20..140, attention ${attention}, title ${n}`, async ($, on) => {
      let facts: unknown = null
      on('state.get', () => ({ value: { value: facts, version: 1 } }))
      facts = { ...FACTS, sefer: 'S-12345', title, status: 'waiting_owner', attention }
      const core = 8 + 1 + (attention ? 4 : 0) + 7 + 3 + '2 owner'.length + 1
      for (let w = 140; w >= 20; w--) {
        const ui = await $.ui.mount(at(w))
        const box = await ui.find({ type: 'Box' })
        const texts = (await ui.findAll({ type: 'Text' })).map((t: { text: string }) => t.text)
        await ui.unmount()
        const row: string = box?.text ?? ''
        const tag = `w=${w} title=${JSON.stringify(title.slice(0, 20))}`
        expect([tag, texts.includes(' tulpar ')]).toEqual([tag, true])
        expect([tag, texts.includes('S-12345')]).toEqual([tag, true])
        expect([tag, texts.includes('2 owner')]).toEqual([tag, true])
        expect([tag, texts.includes(' ! ')]).toEqual([tag, attention])
        if (core <= w) {
          expect([tag, graphemeWidth(row) <= w]).toEqual([tag, true])
          expect([tag, scalarWidth(row) <= w]).toEqual([tag, true])
        }
      }
    })
  }
}

const PENDING = { upgrade_pending: true }

test('an upgrade-pending store draws one dim hint line', async ($, on) => {
  on('state.get', () => ({ value: { value: PENDING, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND })
  expect(await ui.find({ type: 'Text', text: /tulpar/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /store upgrade pending — run any \/tulpar: command/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /owner|running/ })).toBeUndefined()
  await ui.unmount()
})

test('the normal row is unchanged and carries no hint', async ($, on) => {
  on('state.get', () => ({ value: { value: FACTS, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND })
  expect(await ui.find({ type: 'Text', text: /2 owner/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /upgrade/ })).toBeUndefined()
  await ui.unmount()
})

test('the hint shortens, then leaves only the badge, on narrow widths', async ($, on) => {
  on('state.get', () => ({ value: { value: PENDING, version: 1 } }))

  const mid = await $.ui.mount(at(40))
  expect(await mid.find({ type: 'Text', text: /^store upgrade pending$/ })).toBeDefined()
  expect(await mid.find({ type: 'Text', text: /run any/ })).toBeUndefined()
  await mid.unmount()

  const tiny = await $.ui.mount(at(12))
  expect(await tiny.find({ type: 'Text', text: /tulpar/ })).toBeDefined()
  expect(await tiny.find({ type: 'Text', text: /upgrade/ })).toBeUndefined()
  await tiny.unmount()

  for (let w = 10; w <= 80; w++) {
    const ui = await $.ui.mount(at(w))
    const box = await ui.find({ type: 'Box' })
    await ui.unmount()
    const row: string = box?.text ?? ''
    if (w >= 11) expect([w, graphemeWidth(row) <= w]).toEqual([w, true])
  }
})

const WAITING = { ...FACTS, status: 'waiting_owner', owner: 0, reasons: ['waiting_owner_no_decision'] }

test('a waiting_owner sefer with no owner decision says why next to the mark', async ($, on) => {
  on('state.get', () => ({ value: { value: WAITING, version: 1 } }))

  const wide = await $.ui.mount(at(140))
  expect(await wide.find({ type: 'Text', text: /!/ })).toBeDefined()
  expect(await wide.find({ type: 'Text', text: /^waiting_owner, nothing pending — tulpar sefer resume$/ })).toBeDefined()
  await wide.unmount()

  // Narrower: the short wording takes over somewhere between, then nothing.
  const seen = new Set<string>()
  for (let w = 140; w >= 20; w--) {
    const ui = await $.ui.mount(at(w))
    const hit = await ui.find({ type: 'Text', text: /sefer resume/ })
    await ui.unmount()
    seen.add(hit ? (hit.text as string) : 'none')
  }
  expect([...seen].sort()).toEqual(['none', 'stuck: sefer resume', 'waiting_owner, nothing pending — tulpar sefer resume'].sort())
})

test('other attention reasons, or none, draw no reason text', async ($, on) => {
  let facts: unknown = FACTS
  on('state.get', () => ({ value: { value: facts, version: 1 } }))

  for (const f of [FACTS, { ...FACTS, reasons: ['missed_report'] }, { ...WAITING, attention: false }, { ...WAITING, reasons: undefined }]) {
    facts = f
    const ui = await $.ui.mount({ ...BAND })
    expect(await ui.find({ type: 'Text', text: /sefer resume/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('the reason never pushes the row past the width, widths 20..140', async ($, on) => {
  on('state.get', () => ({ value: { value: { ...WAITING, owner: 2 }, version: 1 } }))
  const core = 8 + 1 + 4 + 3 + 3 + '2 owner'.length + 1

  for (let w = 140; w >= 20; w--) {
    const ui = await $.ui.mount(at(w))
    const box = await ui.find({ type: 'Box' })
    const texts = (await ui.findAll({ type: 'Text' })).map((t: { text: string }) => t.text)
    await ui.unmount()
    const row: string = box?.text ?? ''
    for (const need of [' tulpar ', 'S-3', ' ! ', '2 owner']) expect([w, texts.includes(need)]).toEqual([w, true])
    if (core <= w) expect([w, graphemeWidth(row) <= w, scalarWidth(row) <= w]).toEqual([w, true, true])
  }
})

test('a band value without reasons draws the normal row', async ($, on) => {
  on('state.get', () => ({ value: { value: FACTS, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND })
  expect(await ui.find({ type: 'Text', text: /S-3/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /2 owner/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /sefer resume/ })).toBeUndefined()
  await ui.unmount()
})

const STALE = { ...FACTS, hook_warning: 'hooks in this session run tulpar 0.1.8, the CLI is 0.1.10: run /reload-plugins or restart the session' }

test('a stale-hooks warning draws one highlighted segment, shorter when narrow, never past the width', async ($, on) => {
  let facts: unknown = STALE
  on('state.get', () => ({ value: { value: facts, version: 1 } }))

  const wide = await $.ui.mount(at(140))
  expect(await wide.find({ type: 'Text', text: /^ stale hooks: \/reload-plugins $/ })).toBeDefined()
  await wide.unmount()

  const seen = new Set<string>()
  for (let w = 140; w >= 20; w--) {
    const ui = await $.ui.mount(at(w))
    const hit = await ui.find({ type: 'Text', text: /stale hooks/ })
    const box = await ui.find({ type: 'Box' })
    const texts = (await ui.findAll({ type: 'Text' })).map((t: { text: string }) => t.text)
    await ui.unmount()
    seen.add(hit ? (hit.text as string) : 'none')
    for (const need of [' tulpar ', 'S-3', '2 owner']) expect([w, texts.includes(need)]).toEqual([w, true])
    const row: string = box?.text ?? ''
    if (8 + 1 + 4 + 3 + 3 + '2 owner'.length + 1 <= w) expect([w, graphemeWidth(row) <= w]).toEqual([w, true])
  }
  expect([...seen].sort()).toEqual([' stale hooks ', ' stale hooks: /reload-plugins ', 'none'].sort())

  // No warning (null, absent): no segment.
  for (const f of [FACTS, { ...FACTS, hook_warning: null }]) {
    facts = f
    const ui = await $.ui.mount({ ...BAND })
    expect(await ui.find({ type: 'Text', text: /stale hooks/ })).toBeUndefined()
    await ui.unmount()
  }
})

// What the band shows for what `statusline --json` printed: the real refresh (session start)
// runs with the command's output stubbed, then the stored value is drawn. Set up once per test.
const rig = (on: any, $: any) => {
  let out: unknown = null
  let stored: unknown = null
  let version = 1
  on('session.id', () => ({ value: 'sid' }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: '/x' } }))
  on('process.run', () => ({
    value: { exitCode: 0, stdout: typeof out === 'string' ? out : JSON.stringify(out), stderr: '' },
  }))
  on('clock.every', () => ({ value: undefined }))
  on('session.start', () => ({ cwd: '/x' }))
  on('state.get', () => ({ value: { value: stored, version } }))
  on('state.set', (_: unknown, e: { value: unknown }) => {
    stored = e.value
    version += 1
    return { value: { version } }
  })
  return async (printed: unknown, width = 140): Promise<{ texts: string[]; stored: any }> => {
    out = printed
    stored = null
    await $.session.start({ cwd: '/x' })
    for (let i = 0; i < 50 && stored === null; i++) await new Promise(r => setTimeout(r, 10))
    const ui = await $.ui.mount(at(width))
    const texts = (await ui.findAll({ type: 'Text' })).map((t: { text: string }) => t.text)
    await ui.unmount()
    return { texts, stored }
  }
}

test('a dashboard url is kept and shown in the row', async ($, on) => {
  const drawn = rig(on, $)
  const { texts, stored } = await drawn({ ...FACTS, dashboard: { url: 'http://127.0.0.1:27413' } })
  expect(stored.dashboard).toEqual({ url: 'http://127.0.0.1:27413' })
  expect(texts).toContain('http://127.0.0.1:27413')
})

test('a dashboard problem is kept and shown in the row', async ($, on) => {
  const drawn = rig(on, $)
  const problem = 'port 27413 is used by another program'
  const { texts, stored } = await drawn({ ...FACTS, dashboard: { problem } }, 200)
  expect(stored.dashboard).toEqual({ problem })
  expect(texts).toContain(`dashboard: ${problem}`)
})

test('a dashboard problem that names a long store path is kept', async ($, on) => {
  const drawn = rig(on, $)
  const path = `/store/${'a-long-project-folder/'.repeat(12)}tulpar/dashboard/config.json`
  const problem = `port 27413 is used by another program, so the dashboard is not running; to use another port, create ${path} containing {"port": 28000} (any port from 1024 to 65535), then start a new Claude session`
  expect(problem.length).toBeGreaterThan(300)
  expect(problem.length).toBeLessThanOrEqual(1500)
  const { texts, stored } = await drawn({ ...FACTS, dashboard: { problem } }, 250)
  expect(stored.dashboard).toEqual({ problem })
  expect(texts.some(t => t.startsWith('dashboard: port 27413 is used'))).toBe(true)
})

test('a dashboard that is not the local address, or not a bounded problem, is dropped', async ($, on) => {
  const drawn = rig(on, $)
  const bad: unknown[] = [
    { url: 'http://evil:1' },
    { url: 'javascript:alert(1)' },
    { url: 'http://127.0.0.1:27413/' },
    { url: 'http://127.0.0.1:27413@evil.example' },
    { url: 'https://127.0.0.1:27413' },
    { url: 'http://127.0.0.1:99999' },
    { url: 'http://127.0.0.1:123456' },
    { url: 'http://127.0.0.1:' },
    { url: 7 },
    { problem: '' },
    { problem: 'x'.repeat(1501) },
    { problem: 'two\nlines' },
    { problem: 5 },
    { url: 'http://127.0.0.1:27413', problem: 'both' },
    { other: 'x' },
    {},
    [],
    'http://127.0.0.1:27413',
    null,
  ]
  for (const dashboard of bad) {
    const { texts, stored } = await drawn({ ...FACTS, dashboard })
    expect([dashboard, stored !== null && 'dashboard' in stored]).toEqual([dashboard, false])
    expect([dashboard, texts.some(t => /127\.0\.0\.1|evil|dashboard|javascript/.test(t))]).toEqual([dashboard, false])
    expect([dashboard, texts.includes('S-3')]).toEqual([dashboard, true])
  }
})

test('no dashboard field draws the row as before', async ($, on) => {
  const drawn = rig(on, $)
  const { texts, stored } = await drawn(FACTS)
  expect('dashboard' in stored).toBe(false)
  expect(texts.some(t => /127\.0\.0\.1|dashboard/.test(t))).toBe(false)
})

test('the dashboard hint leaves first on a narrow row; a long problem is cut', async ($, on) => {
  const drawn = rig(on, $)
  const narrow = await drawn({ ...FACTS, dashboard: { url: 'http://127.0.0.1:27413' } }, 60)
  expect(narrow.texts.some(t => t.includes('127.0.0.1'))).toBe(false)
  expect(narrow.texts).toContain('S-3')
  const long = 'port 27413 is used by another program, so the dashboard is not running; set another port in the config'
  const wide = await drawn({ ...FACTS, dashboard: { problem: long } }, 250)
  expect(wide.texts.some(t => t.startsWith('dashboard: port 27413') && t.endsWith('…'))).toBe(true)
})

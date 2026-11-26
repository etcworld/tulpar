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

  const cut = await $.ui.mount(at(60))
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
  const cjk = await $.ui.mount(at(66))
  expect(await cjk.find({ type: 'Text', text: / 日本語…$/ })).toBeDefined()
  await cjk.unmount()

  title = '🚀🚀🚀🚀🚀🚀'
  const emoji = await $.ui.mount(at(64))
  expect(await emoji.find({ type: 'Text', text: / 🚀🚀…$/ })).toBeDefined()
  await emoji.unmount()

  title = 'İstanbul çalışması şğü'
  const turkish = await $.ui.mount(at(120))
  expect(await turkish.find({ type: 'Text', text: /İstanbul çalışması şğü/ })).toBeDefined()
  await turkish.unmount()
})

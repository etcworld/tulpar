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

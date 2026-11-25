export type Band = {
  sefer: string
  title: string
  status: string
  owner: number
  orch: number
  running: number
  oldest_role: string | null
  oldest_age_min: number | null
  claims: number
  attention: boolean
}

declare module 'claude-code' {
  interface PluginState {
    tulpar: { band: Band | null }
  }
}

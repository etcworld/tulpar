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
  reasons: string[]
  hook_warning?: string | null
}

export type Pending = { upgrade_pending: true }

declare module 'claude-code' {
  interface PluginState {
    tulpar: { band: Band | Pending | null }
  }
}

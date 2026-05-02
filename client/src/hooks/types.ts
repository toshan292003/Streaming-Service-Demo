// Shared types used across hooks and components

export interface SessionStatus {
  browser_id: string
  active: boolean
  url: string | null
  title: string | null
  headless: boolean
  mobile: boolean
  incognito: boolean
}

export interface PoolStatus {
  active_count: number
  max_sessions: number
  slots_available: number
  sessions: SessionStatus[]
}
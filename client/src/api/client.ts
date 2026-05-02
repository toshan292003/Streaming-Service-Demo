const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
export const WS_BASE = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8000'

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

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

export interface FanoutEntry<T = Record<string, unknown>> {
  browser_id: string
  error?: string
  url?: string
  title?: string
  result?: unknown
  data?: string   // screenshot base64
}

export interface FanoutResponse<T = Record<string, unknown>> {
  results: FanoutEntry<T>[]
}

export interface OpenBrowserRequest {
  browser_id?: string | null
  headless?: boolean
  mobile?: boolean
  incognito?: boolean
}

export interface OpenBrowserResponse {
  browser_id: string
  started: boolean
  message: string
  config: { headless: boolean; mobile: boolean; incognito: boolean }
}

export interface ClickRequest {
  x?: number | null
  y?: number | null
  selector?: string | null
}

export interface TypeRequest {
  text: string
  selector?: string | null
}

export interface ScrollRequest {
  delta_x?: number
  delta_y?: number
  selector?: string | null
}

// ---------------------------------------------------------------------------
// Fetch helper
// ---------------------------------------------------------------------------

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? res.statusText)
  }
  return res.json() as Promise<T>
}

const get  = <T>(path: string)                   => request<T>(path, { method: 'GET' })
const post = <T>(path: string, body?: unknown)   => request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined })

// ---------------------------------------------------------------------------
// Browser lifecycle
// ---------------------------------------------------------------------------

export const browserApi = {
  open:       (body: OpenBrowserRequest)             => post<OpenBrowserResponse>('/browser/open', body),
  close:      (browser_id: string)                   => post<{ stopped: boolean; message: string }>(`/browser/close?browser_id=${browser_id}`),
  status:     ()                                     => get<PoolStatus>('/browser/status'),

  navigate:   (url: string)                          => post<FanoutResponse>('/browser/navigate', { url }),
  back:       ()                                     => post<FanoutResponse>('/browser/back'),
  forward:    ()                                     => post<FanoutResponse>('/browser/forward'),
  refresh:    ()                                     => post<FanoutResponse>('/browser/refresh'),
  screenshot: ()                                     => get<FanoutResponse>('/browser/screenshot'),
  js:         (script: string, args: unknown[] = []) => post<FanoutResponse>('/browser/js', { script, args }),
}

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------

export const interactApi = {
  click:  (body: ClickRequest)  => post<FanoutResponse>('/interact/click', body),
  type:   (body: TypeRequest)   => post<FanoutResponse>('/interact/type', body),
  scroll: (body: ScrollRequest) => post<FanoutResponse>('/interact/scroll', body),
}
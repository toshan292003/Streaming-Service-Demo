import { useCallback, useState } from 'react'
import { api } from '../api/api'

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

export function useBrowser() {
  const [poolStatus, setPoolStatus] = useState<PoolStatus | null>(null)
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState<string | null>(null)

  const run = useCallback(async (fn: () => Promise<any>) => {
    setLoading(true)
    setError(null)
    try {
      return await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchStatus = useCallback(async () => {
    const res = await run(api.browser.status)
    if (res) setPoolStatus(res as PoolStatus)
  }, [run])

  const open = useCallback(async (headless: boolean, mobile: boolean, incognito: boolean) => {
    const res = await run(() => api.browser.open(headless, mobile, incognito))
    if (res) { await fetchStatus(); return res.browser_id as string }
    return null
  }, [run, fetchStatus])

  const close    = useCallback(async (id: string) => { await run(() => api.browser.close(id)); await fetchStatus() }, [run, fetchStatus])
  const navigate = useCallback(async (url: string) => run(() => api.browser.navigate(url)), [run])
  const back     = useCallback(async () => run(api.browser.back), [run])
  const forward  = useCallback(async () => run(api.browser.forward), [run])
  const refresh  = useCallback(async () => run(api.browser.refresh), [run])
  const click    = useCallback(async (x: number, y: number) => run(() => api.interact.click(x, y)), [run])
  const type     = useCallback(async (text: string, sel?: string) => run(() => api.interact.type(text, sel)), [run])
  const scroll   = useCallback(async (dx: number, dy: number) => run(() => api.interact.scroll(dx, dy)), [run])

  return { poolStatus, loading, error, fetchStatus, open, close, navigate, back, forward, refresh, click, type, scroll }
}
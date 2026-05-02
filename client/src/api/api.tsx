import routes from './routes.json'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
export const WS_BASE = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8000'

// Single fetch caller — reads method + path from routes.json
async function call(group: string, key: string, body?: object, params?: Record<string, string>) {
  const route = (routes as any)[group][key]

  let url = `${BASE}${route.path}`
  if (params) url += '?' + new URLSearchParams(params).toString()

  try{
    const res = await fetch(url, {
      method: route.method,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    })
  
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }))
      throw new Error(err.detail ?? res.statusText)
    }
    return res.json()
  }
  catch(e) {
    console.error('API call error:', e)
    throw e instanceof Error ? e : new Error(String(e))
  }
}

// All API calls
export const api = {
  browser: {
    open: (headless: boolean, mobile: boolean, incognito: boolean, browser_id?: string) =>
      call('browser', 'open', { headless, mobile, incognito, browser_id }),
    close: (browser_id: string) => call('browser', 'close', undefined, { browser_id }),
    status: () => call('browser', 'status'),
    navigate: (url: string) => call('browser', 'navigate', { url }),
    back: () => call('browser', 'back'),
    forward: () => call('browser', 'forward'),
    refresh: () => call('browser', 'refresh'),
    screenshot: () => call('browser', 'screenshot'),
    js: (script: string, args: unknown[] = []) => call('browser', 'js', { script, args }),
  },
  interact: {
    click: (x: number, y: number) => call('interact', 'click', { x, y }),
    clickSelector: (selector: string) => call('interact', 'click', { selector }),
    type: (text: string, selector?: string) => call('interact', 'type', { text, selector }),
    scroll: (delta_x: number, delta_y: number) => call('interact', 'scroll', { delta_x, delta_y }),
    scrollSelector: (selector: string) => call('interact', 'scroll', { selector }),
  },
}
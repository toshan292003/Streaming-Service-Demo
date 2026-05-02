import { useCallback, useEffect, useRef, useState } from 'react'
import { WS_BASE } from '../api/client'

export type StreamStatus = 'idle' | 'connecting' | 'live' | 'error' | 'closed'

export interface UseStreamReturn {
  frame: string | null
  status: StreamStatus
  fps: number
  connect: (url?: string) => void
  disconnect: () => void
}

export function useStream(browserId: string): UseStreamReturn {
  const [frame, setFrame]   = useState<string | null>(null)
  const [status, setStatus] = useState<StreamStatus>('idle')
  const [fps, setFps]       = useState(0)

  const wsRef          = useRef<WebSocket | null>(null)
  const frameCountRef  = useRef(0)
  const fpsTimerRef    = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopFpsCounter = () => {
    if (fpsTimerRef.current) {
      clearInterval(fpsTimerRef.current)
      fpsTimerRef.current = null
    }
  }

  const startFpsCounter = () => {
    stopFpsCounter()
    frameCountRef.current = 0
    fpsTimerRef.current = setInterval(() => {
      setFps(frameCountRef.current)
      frameCountRef.current = 0
    }, 1000)
  }

  const disconnect = useCallback(() => {
    wsRef.current?.close()
    wsRef.current = null
    stopFpsCounter()
    setStatus('idle')
    setFrame(null)
    setFps(0)
  }, [])

  const connect = useCallback((initialUrl?: string) => {
    disconnect()

    setStatus('connecting')
    const ws = new WebSocket(`${WS_BASE}/stream/${browserId}`)
    wsRef.current = ws

    ws.onopen = () => {
      setStatus('live')
      startFpsCounter()
      if (initialUrl) ws.send(initialUrl)
    }

    ws.onmessage = (e: MessageEvent<string>) => {
      setFrame(e.data)
      frameCountRef.current++
    }

    ws.onerror = () => {
      setStatus('error')
      stopFpsCounter()
    }

    ws.onclose = () => {
      setStatus(prev => prev === 'live' ? 'closed' : prev)
      stopFpsCounter()
    }
  }, [browserId, disconnect])

  // Clean up on unmount
  useEffect(() => () => { disconnect() }, [disconnect])

  return { frame, status, fps, connect, disconnect }
}
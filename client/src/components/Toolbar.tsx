import { useState, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import type { StreamStatus } from '../hooks/useStream'

interface ToolbarProps {
  browserId: string
  streamStatus: StreamStatus
  fps: number
  loading: boolean
  onNavigate: (url: string) => void
  onBack: () => void
  onForward: () => void
  onRefresh: () => void
  onStreamConnect: () => void
  onStreamDisconnect: () => void
  onClose: () => void
}

const STATUS_COLORS: Record<StreamStatus, string> = {
  idle:       'var(--text-muted)',
  connecting: '#f59e0b',
  live:       'var(--accent)',
  error:      '#ef4444',
  closed:     '#ef4444',
}

export function Toolbar({
  browserId, streamStatus, fps, loading,
  onNavigate, onBack, onForward, onRefresh,
  onStreamConnect, onStreamDisconnect, onClose,
}: ToolbarProps) {
  const [urlValue, setUrlValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const submitUrl = () => {
    const raw = urlValue.trim()
    if (!raw) return
    const url = raw.startsWith('http') ? raw : `https://${raw}`
    onNavigate(url)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') submitUrl()
  }

  const isLive = streamStatus === 'live'

  return (
    <div style={styles.root}>
      {/* Left: browser ID badge + status */}
      <div style={styles.left}>
        <span style={styles.idBadge}>B{browserId}</span>
        <span style={{ ...styles.statusDot, background: STATUS_COLORS[streamStatus] }} />
        <span style={styles.statusLabel}>{streamStatus}</span>
        {isLive && <span style={styles.fps}>{fps} fps</span>}
      </div>

      {/* Center: nav buttons + URL bar */}
      <div style={styles.center}>
        <button style={styles.iconBtn} onClick={onBack}    title="Back"    disabled={loading}>◀</button>
        <button style={styles.iconBtn} onClick={onForward} title="Forward" disabled={loading}>▶</button>
        <button style={styles.iconBtn} onClick={onRefresh} title="Refresh" disabled={loading}>↺</button>

        <input
          ref={inputRef}
          style={styles.urlInput}
          value={urlValue}
          onChange={e => setUrlValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="https://..."
          spellCheck={false}
        />

        <button style={styles.goBtn} onClick={submitUrl} disabled={loading || !urlValue.trim()}>
          GO
        </button>
      </div>

      {/* Right: stream toggle + close */}
      <div style={styles.right}>
        {isLive ? (
          <button style={{ ...styles.streamBtn, ...styles.streamBtnStop }} onClick={onStreamDisconnect}>
            ■ STOP
          </button>
        ) : (
          <button style={{ ...styles.streamBtn, ...styles.streamBtnStart }} onClick={onStreamConnect}>
            ● STREAM
          </button>
        )}
        <button style={styles.closeBtn} onClick={onClose} title="Close browser">✕</button>
      </div>
    </div>
  )
}

const btn: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid var(--border)',
  color: 'var(--text)',
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  cursor: 'pointer',
  padding: '0 10px',
  height: 28,
  letterSpacing: '0.05em',
  transition: 'border-color 0.15s, color 0.15s',
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '0 12px',
    height: 44,
    background: 'var(--surface)',
    borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  },
  left: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  idBadge: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.1em',
    color: 'var(--accent)',
    background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
    padding: '2px 6px',
    border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    flexShrink: 0,
  },
  statusLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    letterSpacing: '0.1em',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  fps: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--accent)',
    opacity: 0.7,
  },
  center: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  iconBtn: {
    ...btn,
    padding: '0 8px',
    flexShrink: 0,
    fontSize: 13,
  },
  urlInput: {
    flex: 1,
    minWidth: 0,
    height: 28,
    background: 'var(--surface-raised)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    fontFamily: 'var(--font-mono)',
    fontSize: 12,
    padding: '0 10px',
    outline: 'none',
    letterSpacing: '0.02em',
  },
  goBtn: {
    ...btn,
    color: 'var(--accent)',
    borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)',
    flexShrink: 0,
    letterSpacing: '0.1em',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  streamBtn: {
    ...btn,
    letterSpacing: '0.1em',
  },
  streamBtnStart: {
    color: 'var(--accent)',
    borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)',
  },
  streamBtnStop: {
    color: '#ef4444',
    borderColor: 'color-mix(in srgb, #ef4444 40%, transparent)',
  },
  closeBtn: {
    ...btn,
    padding: '0 8px',
    color: 'var(--text-muted)',
    fontSize: 13,
  },
}
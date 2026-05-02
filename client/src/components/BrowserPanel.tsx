import { useEffect, useState } from 'react'
import { Toolbar } from './Toolbar'
import { StreamView } from './StreamView'
import { useStream } from '../hooks/useStream'

interface BrowserPanelProps {
  browserId: string
  loading: boolean
  onNavigate: (url: string) => void
  onBack: () => void
  onForward: () => void
  onRefresh: () => void
  onClose: (browserId: string) => void
  onClick: (x: number, y: number) => void
  onScroll: (deltaX: number, deltaY: number) => void
}

export function BrowserPanel({
  browserId, loading,
  onNavigate, onBack, onForward, onRefresh, onClose,
  onClick, onScroll,
}: BrowserPanelProps) {
  const { frame, status, fps, connect, disconnect } = useStream(browserId)
  const [interactive, setInteractive] = useState(true)

  useEffect(() => {
    connect()
    return () => disconnect()
  }, [browserId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={styles.panel}>
      <Toolbar
        browserId={browserId}
        streamStatus={status}
        fps={fps}
        loading={loading}
        onNavigate={onNavigate}
        onBack={onBack}
        onForward={onForward}
        onRefresh={onRefresh}
        onStreamConnect={connect}
        onStreamDisconnect={disconnect}
        onClose={() => { disconnect(); onClose(browserId) }}
      />

      <div style={styles.interactionBar}>
        <label style={styles.toggleLabel}>
          <input
            type="checkbox"
            checked={interactive}
            onChange={e => setInteractive(e.target.checked)}
            style={{ accentColor: 'var(--accent)', marginRight: 6 }}
          />
          <span>click &amp; scroll forwarding</span>
        </label>
        <span style={styles.hint}>
          {interactive ? 'clicking the stream sends events to browser' : 'interaction disabled'}
        </span>
      </div>

      <StreamView
        frame={frame}
        interactive={interactive}
        onInteractClick={onClick}
        onInteractScroll={onScroll}
      />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    overflow: 'hidden',
  },
  interactionBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 12px',
    height: 30,
    background: 'var(--bg)',
    borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  },
  toggleLabel: {
    display: 'flex',
    alignItems: 'center',
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    letterSpacing: '0.08em',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    userSelect: 'none',
  },
  hint: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--text-muted)',
    opacity: 0.5,
    letterSpacing: '0.05em',
  },
}
import { useEffect, useState } from 'react'
import { BrowserPanel } from './components/BrowserPanel'
import { useBrowser } from './hooks/useBrowser'

type BrowserMode = { browser_id: string, headless: boolean; mobile: boolean; incognito: boolean }

const DEFAULT_MODE: BrowserMode = { browser_id: "1", headless: true, mobile: false, incognito: false }

export default function App() {
  const browser = useBrowser()

  // Track which browser IDs are currently open as panels
  const [openIds, setOpenIds] = useState<string[]>([])

  // Options shown in the open-browser modal
  const [pendingMode, setPendingMode] = useState<BrowserMode>(DEFAULT_MODE)
  const [showModal, setShowModal]     = useState(false)

  useEffect(() => {
    console.log('Pending mode changed:', pendingMode)
  },[pendingMode])

  // Sync open panel list from server on mount
  useEffect(() => {
    browser.fetchStatus().then(() => {
      const ids = browser.poolStatus?.sessions.map(s => s.browser_id) ?? []
      setOpenIds(ids)
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleOpen = async () => {
    const id = await browser.open(pendingMode.headless, pendingMode.mobile, pendingMode.incognito)
    if (id) setOpenIds(prev => prev.includes(id) ? prev : [...prev, id])
    setShowModal(false)
    setPendingMode(DEFAULT_MODE)
  }

  const handleClose = async (browserId: string) => {
    await browser.close(browserId)
    setOpenIds(prev => prev.filter(id => id !== browserId))
  }

  const canOpen = (browser.poolStatus?.slots_available ?? 1) > 0

  return (
    <div style={styles.root}>
      {/* ── Header ── */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.logo}>SELENVIEW</span>
          <span style={styles.logoSub}>browser stream</span>
        </div>

        <div style={styles.headerCenter}>
          {browser.error && (
            <span style={styles.errorBanner}>⚠ {browser.error}</span>
          )}
        </div>

        <div style={styles.headerRight}>
          <span style={styles.poolStat}>
            {openIds.length} / {browser.poolStatus?.max_sessions ?? 2} browsers
          </span>
          <button
            style={{ ...styles.headerBtn, ...(canOpen ? {} : styles.headerBtnDisabled) }}
            onClick={() => setShowModal(true)}
            disabled={!canOpen || browser.loading}
          >
            + OPEN BROWSER
          </button>
        </div>
      </header>

      {/* ── Main panels ── */}
      <main style={styles.main}>
        {openIds.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyTitle}>no browsers open</p>
            <p style={styles.emptySubtitle}>click &ldquo;+ OPEN BROWSER&rdquo; to start a session</p>
          </div>
        ) : (
          <div style={styles.panels}>
            {openIds.map(id => (
              <BrowserPanel
                key={id}
                browserId={id}
                loading={browser.loading}
                onNavigate={browser.navigate}
                onBack={browser.back}
                onForward={browser.forward}
                onRefresh={browser.refresh}
                onClose={handleClose}
                onClick={browser.click}
                onScroll={browser.scroll}
              />
            ))}
          </div>
        )}
      </main>

      {/* ── Open browser modal ── */}
      {showModal && (
        <div style={styles.overlay} onClick={() => setShowModal(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <h2 style={styles.modalTitle}>OPEN BROWSER</h2>

            {(['headless', 'mobile', 'incognito'] as const).map(key => (
              <label key={key} style={styles.optionRow}>
                <input
                  type="checkbox"
                  checked={pendingMode[key]}
                  onChange={e => setPendingMode(prev => ({ ...prev, [key]: e.target.checked }))}
                  style={{ accentColor: 'var(--accent)', width: 14, height: 14 }}
                />
                <span style={styles.optionKey}>{key}</span>
                <span style={styles.optionDesc}>{OPTION_DESC[key]}</span>
              </label>
            ))}

            <div style={styles.modalActions}>
              <button style={styles.modalCancel} onClick={() => setShowModal(false)}>CANCEL</button>
              <button style={styles.modalConfirm} onClick={handleOpen}>LAUNCH</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const OPTION_DESC: Record<string, string> = {
  headless:  'run Chrome without a visible window',
  mobile:    'emulate iPhone 12 Pro viewport & UA',
  incognito: 'start in private browsing mode',
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    minHeight: '100vh',
    background: 'var(--bg)',
    color: 'var(--text)',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: 'var(--font-sans)',
  },

  // Header
  header: {
    height: 52,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 20px',
    background: 'var(--surface)',
    borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
  },
  logo: {
    fontFamily: 'var(--font-mono)',
    fontSize: 15,
    fontWeight: 700,
    letterSpacing: '0.2em',
    color: 'var(--accent)',
  },
  logoSub: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    letterSpacing: '0.15em',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  headerCenter: {
    flex: 1,
    display: 'flex',
    justifyContent: 'center',
  },
  errorBanner: {
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    color: '#ef4444',
    background: 'color-mix(in srgb, #ef4444 10%, transparent)',
    border: '1px solid color-mix(in srgb, #ef4444 30%, transparent)',
    padding: '3px 10px',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  poolStat: {
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    color: 'var(--text-muted)',
    letterSpacing: '0.08em',
  },
  headerBtn: {
    background: 'transparent',
    border: '1px solid var(--accent)',
    color: 'var(--accent)',
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    letterSpacing: '0.1em',
    padding: '0 14px',
    height: 30,
    cursor: 'pointer',
    transition: 'background 0.15s',
  },
  headerBtnDisabled: {
    opacity: 0.3,
    cursor: 'not-allowed',
  },

  // Main
  main: {
    flex: 1,
    display: 'flex',
    overflow: 'hidden',
    padding: 12,
    gap: 12,
  },
  panels: {
    display: 'flex',
    flex: 1,
    gap: 12,
    minHeight: 0,
  },

  // Empty state
  empty: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: 'var(--font-mono)',
    fontSize: 18,
    letterSpacing: '0.15em',
    color: 'var(--text-muted)',
    margin: 0,
    textTransform: 'uppercase',
  },
  emptySubtitle: {
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    color: 'var(--text-muted)',
    opacity: 0.5,
    margin: 0,
    letterSpacing: '0.05em',
  },

  // Modal
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    backdropFilter: 'blur(2px)',
  },
  modal: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    padding: 28,
    width: 380,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  modalTitle: {
    fontFamily: 'var(--font-mono)',
    fontSize: 13,
    letterSpacing: '0.2em',
    color: 'var(--accent)',
    margin: 0,
  },
  optionRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    cursor: 'pointer',
  },
  optionKey: {
    fontFamily: 'var(--font-mono)',
    fontSize: 12,
    color: 'var(--text)',
    letterSpacing: '0.08em',
    width: 76,
    flexShrink: 0,
  },
  optionDesc: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--text-muted)',
    letterSpacing: '0.04em',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  modalCancel: {
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--text-muted)',
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    letterSpacing: '0.1em',
    padding: '0 16px',
    height: 32,
    cursor: 'pointer',
  },
  modalConfirm: {
    background: 'var(--accent)',
    border: '1px solid var(--accent)',
    color: '#000',
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '0.1em',
    padding: '0 20px',
    height: 32,
    cursor: 'pointer',
  },
}
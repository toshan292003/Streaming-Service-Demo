import { useRef, useCallback } from 'react'

const BROWSER_W = Number(import.meta.env.VITE_BROWSER_WIDTH  ?? 1280)
const BROWSER_H = Number(import.meta.env.VITE_BROWSER_HEIGHT ?? 720)

interface StreamViewProps {
  frame: string | null
  interactive: boolean
  onInteractClick?: (x: number, y: number) => void
  onInteractScroll?: (deltaX: number, deltaY: number) => void
}

export function StreamView({ frame, interactive, onInteractClick, onInteractScroll }: StreamViewProps) {
  const imgRef = useRef<HTMLImageElement>(null)

  const toBrowserCoords = useCallback((clientX: number, clientY: number) => {
    const rect = imgRef.current?.getBoundingClientRect()
    if (!rect) return null
    return {
      x: Math.round((clientX - rect.left) * (BROWSER_W / rect.width)),
      y: Math.round((clientY - rect.top)  * (BROWSER_H / rect.height)),
    }
  }, [])

  const handleClick = useCallback((e: React.MouseEvent<HTMLImageElement>) => {
    if (!interactive || !onInteractClick) return
    const coords = toBrowserCoords(e.clientX, e.clientY)
    if (coords) onInteractClick(coords.x, coords.y)
  }, [interactive, onInteractClick, toBrowserCoords])

  const handleWheel = useCallback((e: React.WheelEvent<HTMLImageElement>) => {
    if (!interactive || !onInteractScroll) return
    e.preventDefault()
    onInteractScroll(Math.round(e.deltaX), Math.round(e.deltaY))
  }, [interactive, onInteractScroll])

  return (
    <div style={styles.wrapper}>
      {frame ? (
        <img
          ref={imgRef}
          src={frame}
          alt="browser stream"
          draggable={false}
          onClick={handleClick}
          onWheel={handleWheel}
          style={{ ...styles.img, cursor: interactive ? 'crosshair' : 'default' }}
        />
      ) : (
        <div style={styles.empty}>
          <span style={styles.emptyIcon}>⬛</span>
          <span style={styles.emptyText}>no signal</span>
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    width: '100%',
    aspectRatio: '16 / 9',
    background: '#050507',
    overflow: 'hidden',
    position: 'relative',
    borderTop: '1px solid var(--border)',
  },
  img: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
    userSelect: 'none',
  },
  empty: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyIcon:  { fontSize: 32, opacity: 0.15 },
  emptyText:  { fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.15em', color: 'var(--text-muted)', textTransform: 'uppercase' },
}
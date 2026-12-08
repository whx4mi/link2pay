'use client'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export default function StorefrontOverlay({ children, onClose, busy = false, title, flushBottom = false }: { children: ReactNode; onClose: () => void; busy?: boolean; title: string; flushBottom?: boolean }) {
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const busyRef = useRef(busy)
  busyRef.current = busy
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busyRef.current) { e.preventDefault(); closeRef.current() }
      if (e.key !== 'Tab') return
      const nodes = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], textarea:not(:disabled), [tabindex="0"]')
      if (!nodes?.length) { e.preventDefault(); return }
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', onKey); previousFocus?.focus() }
  }, [])
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50, padding: 0 }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="page" style={{ maxWidth: 560, width: '100%', margin: 0, maxHeight: '92dvh', overflowY: 'auto', background: 'var(--bg, #0d0e12)', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: flushBottom ? '0 16px' : '0 16px 32px' }}>
        {children}
      </div>
    </div>
  )
}


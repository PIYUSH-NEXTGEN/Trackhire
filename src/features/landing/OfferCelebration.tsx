import { useEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { PartyPopper, X } from 'lucide-react'

interface ConfettiPiece {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  length: number
  rotation: number
  spin: number
  color: string
  shape: 'rect' | 'circle' | 'ribbon'
  wobble: number
  wobbleSpeed: number
  delay: number
}

const LIGHT_CONFETTI = ['#212529', '#495057', '#8a9a92', '#c9a227', '#e3bd62', '#f0dfb8']
const DARK_CONFETTI = ['#f8f9fa', '#ced4da', '#9bb0a6', '#e7c878', '#c9a227', '#6f5c34']

function createConfetti(width: number, height: number, isDark: boolean): ConfettiPiece[] {
  const palette = isDark ? DARK_CONFETTI : LIGHT_CONFETTI
  const pieces: ConfettiPiece[] = []

  const makePiece = (x: number, y: number, vx: number, vy: number, delay: number): ConfettiPiece => {
    const size = 5 + Math.random() * 6
    const shapeRoll = Math.random()
    const shape: ConfettiPiece['shape'] =
      shapeRoll < 0.16 ? 'circle' : shapeRoll < 0.42 ? 'ribbon' : 'rect'

    return {
      x,
      y,
      vx,
      vy,
      size,
      length: size * (1.2 + Math.random() * 1.4),
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.28,
      color: palette[Math.floor(Math.random() * palette.length)] ?? palette[0]!,
      shape,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.08 + Math.random() * 0.12,
      delay,
    }
  }

  const addBurst = (originX: number, originY: number, baseAngle: number, count: number) => {
    for (let index = 0; index < count; index += 1) {
      const angle = baseAngle + (Math.random() - 0.5) * Math.PI * 0.36
      const speed = 12 + Math.random() * 13
      pieces.push(
        makePiece(
          originX + (Math.random() - 0.5) * 16,
          originY + (Math.random() - 0.5) * 16,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          Math.random() * 80,
        ),
      )
    }
  }

  addBurst(width * 0.06, height * 0.78, -Math.PI * 0.3, 58)
  addBurst(width * 0.94, height * 0.78, -Math.PI * 0.7, 58)

  for (let index = 0; index < 34; index += 1) {
    pieces.push(
      makePiece(
        Math.random() * width,
        -20 - Math.random() * 80,
        (Math.random() - 0.5) * 2,
        2 + Math.random() * 3.5,
        Math.random() * 450,
      ),
    )
  }

  return pieces
}

export interface OfferCelebrationProps {
  open: boolean
  offerCount: number
  isDark: boolean
  themeStyle: CSSProperties
  onClose: () => void
}

export function OfferCelebration({
  open,
  offerCount,
  isDark,
  themeStyle,
  onClose,
}: OfferCelebrationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusFrame = requestAnimationFrame(() => dialogRef.current?.focus())

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }

      if (event.key !== 'Tab') return

      const dialog = dialogRef.current
      if (!dialog) return

      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled])'))
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return

      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      cancelAnimationFrame(focusFrame)
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [open, onClose])

  useEffect(() => {
    if (!open) return

    const canvas = canvasRef.current
    if (!canvas) return

    const context = canvas.getContext('2d')
    if (!context) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let width = window.innerWidth
    let height = window.innerHeight

    const applySize = () => {
      width = window.innerWidth
      height = window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    applySize()
    window.addEventListener('resize', applySize)

    const pieces = createConfetti(width, height, isDark)
    let last = performance.now()
    const start = last
    let frame = 0

    const draw = (now: number) => {
      const elapsed = now - start
      const delta = Math.min(2, (now - last) / 16.667)
      last = now

      context.clearRect(0, 0, width, height)

      const fade = elapsed > 2900 ? Math.max(0, 1 - (elapsed - 2900) / 900) : 1

      for (const piece of pieces) {
        if (elapsed < piece.delay) continue

        piece.vy += 0.24 * delta
        piece.vx *= Math.pow(0.992, delta)
        piece.x += piece.vx * delta
        piece.y += piece.vy * delta
        piece.rotation += piece.spin * delta
        piece.wobble += piece.wobbleSpeed * delta

        if (piece.y > height + 30) continue

        context.save()
        context.globalAlpha = fade
        context.translate(piece.x + Math.sin(piece.wobble) * 3, piece.y)
        context.rotate(piece.rotation)
        context.fillStyle = piece.color

        if (piece.shape === 'circle') {
          context.beginPath()
          context.arc(0, 0, piece.size * 0.34, 0, Math.PI * 2)
          context.fill()
        } else if (piece.shape === 'ribbon') {
          const flutter = 0.3 + Math.abs(Math.cos(piece.wobble)) * 0.7
          context.fillRect(-piece.size / 2, -piece.length / 2, piece.size, piece.length * flutter)
        } else {
          context.fillRect(-piece.size / 2, -piece.size * 0.28, piece.size, piece.size * 0.56)
        }

        context.restore()
      }

      if (elapsed < 3800) {
        frame = requestAnimationFrame(draw)
      } else {
        context.clearRect(0, 0, width, height)
      }
    }

    frame = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', applySize)
      context.clearRect(0, 0, width, height)
    }
  }, [open, isDark])

  if (!open) return null

  return createPortal(
    <div
      style={{ ...themeStyle, color: 'var(--l-text)' }}
      className="animate-offer-overlay fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-5 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="offer-celebration-title"
        aria-describedby="offer-celebration-description"
        tabIndex={-1}
        className="animate-offer-card relative z-10 w-full max-w-[430px] rounded-[22px] border border-[var(--l-border)] bg-[var(--l-surface)] p-7 text-center shadow-[0_32px_90px_-24px_rgba(0,0,0,0.6)] outline-none sm:p-9"
      >
        <button
          type="button"
          aria-label="Close celebration"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--l-muted)] transition-colors hover:bg-[var(--l-surface-hover)] hover:text-[var(--l-text)]"
        >
          <X size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>

        <div className="animate-offer-seal mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[var(--l-offer-border)] bg-[var(--l-offer-soft)] text-[var(--l-offer-ink)]">
          <PartyPopper size={27} strokeWidth={1.7} aria-hidden="true" />
        </div>

        <p className="mt-6 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--l-muted)]">
          Offer #{offerCount} · Confirmed
        </p>

        <h2
          id="offer-celebration-title"
          className="mt-3 text-[clamp(30px,7vw,38px)] font-bold leading-[1.05] tracking-[-1.4px] text-[var(--l-text)]"
        >
          You got an offer.
        </h2>

        <p
          id="offer-celebration-description"
          className="mx-auto mt-3 max-w-[320px] text-[14px] leading-[1.65] text-[var(--l-muted)]"
        >
          Congratulations. All those applications, messages, and follow-ups led to a yes. Take a
          moment to enjoy this one.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[var(--l-text)] px-5 text-[14px] font-semibold text-[var(--l-bg)] transition-colors hover:bg-[var(--l-accent-hover)]"
        >
          Back to my tally
        </button>

        <p className="mt-4 text-[11px] text-[var(--l-muted)]">
          One step closer to the right next move.
        </p>
      </div>
    </div>,
    document.body,
  )
}

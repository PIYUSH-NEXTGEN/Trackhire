import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { SiteNavbar } from '@/components/shared/SiteNavbar'
import { SearchCounterSection } from '@/features/landing/SearchCounterSection'
import { useThemeStore } from '@/stores/themeStore'

const PEEPS = [
  '381d6479-f5b5-49ca-82f3-474c87c62996',
  '9df39fca-20db-4273-bf7e-488d04a13321',
  '3c8ee64a-67b3-4a2c-84d5-c665c725e7c5',
  '3ccafa92-f479-4885-a6fb-0af92993b7f6',
  '735686b6-9bd5-4ab1-9fe6-59c50b5e2eb0',
  '3f775475-8920-4f55-b7c1-16bf192a0b1f',
  'b56ceaf5-7fb3-40a2-bb1a-d41c547c71ca',
  '4bd0452d-b321-4488-b57a-0c52dc73ceb1',
  '5d3553c5-a46f-4238-bcb5-02ff60b0f907',
  '6669baf9-e6d8-476b-abd4-e3d52517aee8',
  '2a2fffcb-9e4e-4610-a2ec-c2c334e29001',
  '742a5c0b-c77f-4ab3-96eb-dbca387f5ff8',
  'da0b3073-d6fd-46d2-a1f6-747fbfedf2b1',
  'd9738cd5-9685-47c4-9eab-e004c4d83776',
  '706557e0-8408-4b07-bcab-2968cf4c493e',
].map(
  (id) =>
    `https://wbarljqnwyapytycfglm.supabase.co/storage/v1/object/public/canvas_assets/c5b084d7-d978-4942-8775-19c92226e9c1/${id}.svg`,
)

const PEEP_WIDTH = 240
const PEEP_HEIGHT = 324

interface PeepSprite {
  light: HTMLCanvasElement
  dark: HTMLCanvasElement
}

let peepsPromise: Promise<(PeepSprite | null)[]> | null = null

function createSpriteCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = PEEP_WIDTH
  canvas.height = PEEP_HEIGHT
  return canvas
}

async function rasterizePeep(url: string): Promise<PeepSprite | null> {
  try {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.src = url
    await image.decode()

    const light = createSpriteCanvas()
    const dark = createSpriteCanvas()
    const lightContext = light.getContext('2d', { willReadFrequently: true })
    const darkContext = dark.getContext('2d')
    if (!lightContext || !darkContext) return null

    lightContext.drawImage(image, 0, 0, PEEP_WIDTH, PEEP_HEIGHT)

    try {
      const source = lightContext.getImageData(0, 0, PEEP_WIDTH, PEEP_HEIGHT)
      const lightData = lightContext.createImageData(PEEP_WIDTH, PEEP_HEIGHT)
      const darkData = lightContext.createImageData(PEEP_WIDTH, PEEP_HEIGHT)
      lightData.data.set(source.data)
      darkData.data.set(source.data)

      for (let i = 0; i < source.data.length; i += 4) {
        const gray = Math.round(
          source.data[i] * 0.2126 + source.data[i + 1] * 0.7152 + source.data[i + 2] * 0.0722,
        )
        lightData.data[i] = gray
        lightData.data[i + 1] = gray
        lightData.data[i + 2] = gray
        const inverted = 255 - gray
        darkData.data[i] = inverted
        darkData.data[i + 1] = inverted
        darkData.data[i + 2] = inverted
      }

      lightContext.putImageData(lightData, 0, 0)
      darkContext.putImageData(darkData, 0, 0)
    } catch {
      lightContext.clearRect(0, 0, PEEP_WIDTH, PEEP_HEIGHT)
      lightContext.filter = 'grayscale(1)'
      lightContext.drawImage(image, 0, 0, PEEP_WIDTH, PEEP_HEIGHT)
      darkContext.filter = 'grayscale(1) invert(1)'
      darkContext.drawImage(image, 0, 0, PEEP_WIDTH, PEEP_HEIGHT)
    }

    return { light, dark }
  } catch {
    return null
  }
}

function loadPeeps(): Promise<(PeepSprite | null)[]> {
  if (!peepsPromise) {
    peepsPromise = Promise.all(PEEPS.map((url) => rasterizePeep(url)))
  }
  return peepsPromise
}

const ArrowIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0">
    <path
      d="M5 12h14M13 6l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const LANDING_LIGHT = {
  '--l-bg': '#f8f9fa',
  '--l-text': '#212529',
  '--l-muted': '#495057',
  '--l-surface': '#ffffff',
  '--l-surface-hover': '#e9ecef',
  '--l-border': '#ced4da',
  '--l-border-strong': '#adb5bd',
  '--l-accent': '#212529',
  '--l-accent-hover': '#343a40',
  '--l-accent-fg': '#f8f9fa',
  '--l-accent-from': '#343a40',
  '--l-accent-to': '#212529',
  '--l-sweep': 'rgba(248, 249, 250, 0.2)',
  '--l-btn-shadow':
    'inset 0 1px 0 rgba(255,255,255,.18), 0 0 0 1px rgba(33,37,41,.9), 0 16px 40px -12px rgba(33,37,41,.45)',
  '--l-icon-shadow': '0 8px 20px -8px rgba(33, 37, 41, 0.55)',
  '--l-orb-1': '#f8f9fa',
  '--l-orb-2': '#dee2e6',
  '--l-orb-3': '#ced4da',
  '--l-orb-4': '#e9ecef',
  '--l-fade': 'rgba(248, 249, 250, 1)',
  '--l-fade-mid': 'rgba(248, 249, 250, 0.75)',
  '--l-underline-1': '#6c757d',
  '--l-underline-2': '#212529',
  '--l-underline-3': '#495057',
  '--l-offer-soft': '#fbf6e9',
  '--l-offer-border': '#d9c9a3',
  '--l-offer-ink': '#7a5a16',
} as CSSProperties

const LANDING_DARK = {
  '--l-bg': '#000000',
  '--l-text': '#f8f9fa',
  '--l-muted': '#ced4da',
  '--l-surface': '#000000',
  '--l-surface-hover': '#1a1a1a',
  '--l-border': '#2a2a2a',
  '--l-border-strong': '#484848',
  '--l-accent': '#f8f9fa',
  '--l-accent-hover': '#e9ecef',
  '--l-accent-fg': '#000000',
  '--l-accent-from': '#ffffff',
  '--l-accent-to': '#e9ecef',
  '--l-sweep': 'rgba(0, 0, 0, 0.16)',
  '--l-btn-shadow':
    'inset 0 1px 0 rgba(255,255,255,.7), 0 0 0 1px rgba(248,249,250,.9), 0 16px 40px -12px rgba(0,0,0,.55)',
  '--l-orb-1': '#000000',
  '--l-orb-2': '#0f0f0f',
  '--l-orb-3': '#1a1a1a',
  '--l-orb-4': '#080808',
  '--l-fade': 'rgba(0, 0, 0, 1)',
  '--l-fade-mid': 'rgba(0, 0, 0, 0.75)',
  '--l-underline-1': '#adb5bd',
  '--l-underline-2': '#f8f9fa',
  '--l-underline-3': '#ced4da',
  '--l-offer-soft': '#17130b',
  '--l-offer-border': '#5c4a24',
  '--l-offer-ink': '#e7c878',
} as CSSProperties

export function LandingPage() {
  const crowdRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const resolvedTheme = useThemeStore((state) => state.resolved)
  const isDark = resolvedTheme === 'dark'
  const isDarkRef = useRef(isDark)
  const workerRef = useRef<Worker | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [showSectionNavbar, setShowSectionNavbar] = useState(false)

  useEffect(() => {
    const updateNavbar = () => {
      const hero = heroRef.current
      if (!hero) return
      setShowSectionNavbar(hero.getBoundingClientRect().bottom <= 1)
    }

    updateNavbar()
    window.addEventListener('scroll', updateNavbar, { passive: true })
    window.addEventListener('resize', updateNavbar)

    return () => {
      window.removeEventListener('scroll', updateNavbar)
      window.removeEventListener('resize', updateNavbar)
    }
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(media.matches)

    const updateMotion = () => setReducedMotion(media.matches)
    media.addEventListener('change', updateMotion)

    return () => media.removeEventListener('change', updateMotion)
  }, [])

  const themeStyle = useMemo<CSSProperties>(
    () => (isDark ? LANDING_DARK : LANDING_LIGHT),
    [isDark],
  )

  const landingStyle = useMemo<CSSProperties>(
    () => ({
      ...themeStyle,
      backgroundColor: 'var(--l-bg)',
      color: 'var(--l-text)',
    }),
    [themeStyle],
  )

  useEffect(() => {
    isDarkRef.current = isDark
    workerRef.current?.postMessage({ type: 'theme', dark: isDark })
  }, [isDark])

  useEffect(() => {
    const crowd = crowdRef.current
    if (
      !crowd ||
      typeof Worker === 'undefined' ||
      !('transferControlToOffscreen' in HTMLCanvasElement.prototype)
    ) {
      return
    }

    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%'
    crowd.appendChild(canvas)

    let cancelled = false
    let resizeHandler: (() => void) | null = null
    let pointerHandler: ((event: PointerEvent) => void) | null = null
    let worker: Worker | null = null

    const setup = async (loaded: (PeepSprite | null)[]) => {
      let bitmaps: ({ light: ImageBitmap; dark: ImageBitmap } | null)[]
      try {
        bitmaps = await Promise.all(
          loaded.map(async (sprite) => {
            if (!sprite) return null
            return {
              light: await createImageBitmap(sprite.light),
              dark: await createImageBitmap(sprite.dark),
            }
          }),
        )
      } catch {
        return
      }

      if (cancelled) {
        bitmaps.forEach((sprite) => {
          sprite?.light.close()
          sprite?.dark.close()
        })
        return
      }

      let offscreen: OffscreenCanvas
      try {
        offscreen = canvas.transferControlToOffscreen()
      } catch {
        bitmaps.forEach((sprite) => {
          sprite?.light.close()
          sprite?.dark.close()
        })
        return
      }

      worker = new Worker(new URL('./crowdWorker.ts', import.meta.url), {
        type: 'module',
      })
      workerRef.current = worker

      const rect = crowd.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const transfer: Transferable[] = [offscreen]
      for (const sprite of bitmaps) {
        if (sprite) transfer.push(sprite.light, sprite.dark)
      }

      worker.postMessage(
        {
          type: 'init',
          canvas: offscreen,
          sprites: bitmaps,
          width: rect.width,
          height: rect.height,
          dpr,
          dark: isDarkRef.current,
          reducedMotion,
        },
        transfer,
      )

      resizeHandler = () => {
        const next = crowd.getBoundingClientRect()
        worker?.postMessage({
          type: 'resize',
          width: next.width,
          height: next.height,
          dpr: Math.min(window.devicePixelRatio || 1, 1.5),
        })
      }
      pointerHandler = (event: PointerEvent) => {
        worker?.postMessage({
          type: 'pointer',
          x: event.clientX / window.innerWidth,
        })
      }

      window.addEventListener('resize', resizeHandler)
      window.addEventListener('pointermove', pointerHandler)
    }

    void loadPeeps().then((loaded) => setup(loaded))

    return () => {
      cancelled = true
      if (resizeHandler) window.removeEventListener('resize', resizeHandler)
      if (pointerHandler) window.removeEventListener('pointermove', pointerHandler)
      worker?.terminate()
      if (workerRef.current === worker) workerRef.current = null
      canvas.remove()
    }
  }, [reducedMotion])

  return (
    <div
      style={landingStyle}
      className="relative isolate w-full font-sans antialiased"
    >
      <div ref={heroRef} className="relative min-h-screen w-full overflow-hidden">
        <div
          className="pointer-events-none absolute left-1/2 top-[-260px] -ml-[450px] h-[760px] w-[900px] animate-orb-spin rounded-full opacity-80 will-change-transform"
          style={{
            backgroundImage:
              'radial-gradient(48% 48% at 38% 40%, var(--l-orb-2) 0%, transparent 72%), radial-gradient(42% 42% at 63% 42%, var(--l-orb-3) 0%, transparent 74%), radial-gradient(52% 52% at 52% 62%, var(--l-orb-4) 0%, transparent 76%)',
          }}
        />

        {!showSectionNavbar ? (
          <SiteNavbar headerClassName="absolute left-0 right-0 top-2 z-20 h-20" />
        ) : null}

        <main className="relative z-[5] flex min-h-screen flex-col items-center justify-center px-5 pb-24 pt-[132px] text-center">
          <h1 className="animate-rise text-[clamp(48px,6.4vw,82px)] font-bold leading-[0.98] tracking-[-3.6px] text-[var(--l-text)]">
            Your job tracking,
            <br />
            <span className="relative inline-block">
              in one place.
              <svg
                viewBox="0 0 520 22"
                preserveAspectRatio="none"
                className="absolute -bottom-[14px] left-[-1%] h-[22px] w-[102%] overflow-visible"
              >
                <defs>
                  <linearGradient id="underline-gradient" x1="0" x2="1">
                    <stop style={{ stopColor: 'var(--l-underline-1)' }} />
                    <stop offset=".55" style={{ stopColor: 'var(--l-underline-2)' }} />
                    <stop offset="1" style={{ stopColor: 'var(--l-underline-3)' }} />
                  </linearGradient>
                </defs>
                <path
                  pathLength="1"
                  d="M6 14C120 4 300 3 514 12"
                  className="animate-underline-draw fill-none stroke-[5] [stroke:url(#underline-gradient)] [stroke-linecap:round] [stroke-dasharray:1] [stroke-dashoffset:1]"
                />
              </svg>
            </span>
          </h1>

          <p className="mx-auto mt-[30px] max-w-[720px] animate-rise text-[19px] leading-[1.55] text-[var(--l-muted)]">
            Track job links, cold DM follow-ups, and key totals from your job search in one
            private workspace. No account, no server. Your records stay in this browser.
          </p>

          <div className="mt-[30px] flex animate-rise justify-center">
            <a
              href="#counters"
              className="group relative inline-flex h-14 items-center justify-center gap-2.5 overflow-hidden rounded-xl px-[34px] text-[17px] font-bold text-[var(--l-accent-fg)]"
              style={{
                background: 'linear-gradient(to bottom, var(--l-accent-from), var(--l-accent-to))',
                boxShadow: 'var(--l-btn-shadow)',
              }}
            >
              <span
                className="absolute inset-y-0 -left-[60%] w-[40%] animate-button-sweep will-change-transform"
                style={{
                  background: 'linear-gradient(to right, transparent, var(--l-sweep), transparent)',
                }}
              />
              <span className="relative">Start tracking</span>
              <span className="relative transition-transform group-hover:translate-x-[3px]">
                <ArrowIcon />
              </span>
            </a>
          </div>
        </main>

        <div
          ref={crowdRef}
          className="pointer-events-none absolute bottom-0 left-0 z-[3] h-[34vh] w-full opacity-30 sm:h-[40vh] sm:opacity-100"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-[42vh]"
          style={{
            background: 'linear-gradient(to bottom, var(--l-fade), var(--l-fade-mid), transparent)',
          }}
          aria-hidden="true"
        />
      </div>

      <SearchCounterSection themeStyle={themeStyle} isDark={isDark} />

      {showSectionNavbar ? (
        <SiteNavbar headerClassName="fixed left-0 right-0 top-0 z-30 h-20" />
      ) : null}
    </div>
  )
}

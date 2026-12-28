interface CrowdSprite {
  light: ImageBitmap
  dark: ImageBitmap
}

export interface CrowdInitMessage {
  type: 'init'
  canvas: OffscreenCanvas
  sprites: (CrowdSprite | null)[]
  width: number
  height: number
  dpr: number
  dark: boolean
  reducedMotion: boolean
}

export interface CrowdResizeMessage {
  type: 'resize'
  width: number
  height: number
  dpr: number
}

export interface CrowdThemeMessage {
  type: 'theme'
  dark: boolean
}

export interface CrowdPointerMessage {
  type: 'pointer'
  x: number
}

export type CrowdWorkerMessage =
  | CrowdInitMessage
  | CrowdResizeMessage
  | CrowdThemeMessage
  | CrowdPointerMessage

interface Person {
  peep: number
  t: number
  dir: number
  speed: number
  x: number
  depth: number
  width: number
  height: number
}

const CROWD_COUNT = 64
const PEEP_COUNT = 15

let canvas: OffscreenCanvas | null = null
let context: OffscreenCanvasRenderingContext2D | null = null
let sprites: (CrowdSprite | null)[] = []
let people: Person[] = []
let timer: ReturnType<typeof setInterval> | undefined
let cssWidth = 0
let cssHeight = 0
let dpr = 1
let dark = false
let mx = 0
let tx = 0
let last = 0

function place(person: Person, anywhere = false) {
  person.t = 31 + Math.random() * 54
  person.width = 146 + (person.t - 31.8) * 2.62
  person.height = person.width * 1.35
  person.dir = Math.random() < 0.5 ? 1 : -1
  person.speed = 108 / (9 + Math.random() * 27)
  person.x = anywhere ? -5 + Math.random() * 110 : person.dir > 0 ? -5 : 104
  person.depth = (person.t - 31) / 54
  person.peep = Math.floor(Math.random() * PEEP_COUNT)
}

function applyCanvasSize() {
  if (!canvas) return
  const width = Math.max(1, Math.round(cssWidth * dpr))
  const height = Math.max(1, Math.round(cssHeight * dpr))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
}

function draw() {
  if (!context || cssWidth <= 0 || cssHeight <= 0) return

  context.setTransform(dpr, 0, 0, dpr, 0, 0)
  context.clearRect(0, 0, cssWidth, cssHeight)
  if (sprites.length === 0 || people.length === 0) return

  people.sort((a, b) => a.t - b.t)
  const key = dark ? 'dark' : 'light'

  for (const person of people) {
    const sprite = sprites[person.peep]?.[key]
    if (!sprite) continue

    const cx = ((person.x - mx * person.depth * 3) / 100) * cssWidth
    const cy = (person.t / 100) * cssHeight

    context.save()
    context.globalAlpha = 0.55 + person.depth * 0.45
    context.translate(cx, cy)
    if (person.dir < 0) context.scale(-1, 1)
    context.drawImage(
      sprite,
      -person.width / 2,
      -person.height / 2,
      person.width,
      person.height,
    )
    context.restore()
  }
}

function step() {
  const now = performance.now()
  if (last === 0) last = now
  const elapsed = now - last
  if (elapsed < 33) return

  const dt = Math.min(0.1, elapsed / 1000)
  last = now
  mx += (tx - mx) * 0.06
  const mobileSpeedScale = cssWidth < 640 ? 1440 / cssWidth : 1

  for (const person of people) {
    person.x += person.dir * person.speed * mobileSpeedScale * dt
    if (person.x > 104 || person.x < -6) place(person)
  }

  draw()
}

function start() {
  if (timer !== undefined) clearInterval(timer)
  last = 0
  timer = undefined
  if (!reducedMotion) timer = setInterval(step, 33)
}

let reducedMotion = false

function handleMessage(message: CrowdWorkerMessage) {
  if (message.type === 'init') {
    canvas = message.canvas
    context = canvas.getContext('2d')
    sprites = message.sprites
    cssWidth = message.width
    cssHeight = message.height
    dpr = message.dpr
    dark = message.dark
    reducedMotion = message.reducedMotion

    people = []
    for (let i = 0; i < CROWD_COUNT; i++) {
      const person: Person = {
        peep: 0,
        t: 0,
        dir: 1,
        speed: 0,
        x: 0,
        depth: 0,
        width: 0,
        height: 0,
      }
      place(person, true)
      people.push(person)
    }

    applyCanvasSize()
    draw()
    start()
    return
  }

  if (message.type === 'resize') {
    cssWidth = message.width
    cssHeight = message.height
    dpr = message.dpr
    applyCanvasSize()
    draw()
    return
  }

  if (message.type === 'theme') {
    dark = message.dark
    draw()
    return
  }

  tx = message.x - 0.5
}

self.onmessage = (event: MessageEvent<CrowdWorkerMessage>) => {
  handleMessage(event.data)
}

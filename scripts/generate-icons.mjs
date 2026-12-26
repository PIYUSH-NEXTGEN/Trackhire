// Generates the PWA icons (PNG) without external dependencies.
// Run: node scripts/generate-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdir, writeFile } from 'node:fs/promises'

const BACKGROUND = [0x21, 0x25, 0x29]
const FOREGROUND = [0xf8, 0xf9, 0xfa]

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const typeBuffer = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  header[10] = 0
  header[11] = 0
  header[12] = 0
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    signature,
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function insideRoundedSquare(u, v, radius) {
  const half = 0.5
  const qx = Math.max(Math.abs(u) - (half - radius), 0)
  const qy = Math.max(Math.abs(v) - (half - radius), 0)
  return Math.abs(u) <= half && Math.abs(v) <= half && qx * qx + qy * qy <= radius * radius
}

function insideStar(u, v, size) {
  const nx = Math.abs(u / size)
  const ny = Math.abs(v / size)
  return Math.sqrt(nx) + Math.sqrt(ny) <= 1
}

function makeIcon(size, { rounded, starSize = 0.27 }) {
  const rgba = Buffer.alloc(size * size * 4)
  const samples = 3
  const cornerRadius = 0.2
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let bgCoverage = 0
      let starCoverage = 0
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const u = (x + (sx + 0.5) / samples) / size - 0.5
          const v = (y + (sy + 0.5) / samples) / size - 0.5
          const inBg = rounded ? insideRoundedSquare(u, v, cornerRadius) : true
          if (!inBg) continue
          bgCoverage += 1
          if (insideStar(u, v, starSize)) starCoverage += 1
        }
      }
      const total = samples * samples
      const alpha = bgCoverage / total
      const star = starCoverage / total
      const offset = (y * size + x) * 4
      rgba[offset] = Math.round(BACKGROUND[0] * (1 - star) + FOREGROUND[0] * star)
      rgba[offset + 1] = Math.round(BACKGROUND[1] * (1 - star) + FOREGROUND[1] * star)
      rgba[offset + 2] = Math.round(BACKGROUND[2] * (1 - star) + FOREGROUND[2] * star)
      rgba[offset + 3] = Math.round(alpha * 255)
    }
  }
  return encodePng(size, size, rgba)
}

const outDir = new URL('../public/icons/', import.meta.url)
await mkdir(outDir, { recursive: true })
await writeFile(new URL('icon-192.png', outDir), makeIcon(192, { rounded: true }))
await writeFile(new URL('icon-512.png', outDir), makeIcon(512, { rounded: true }))
await writeFile(
  new URL('icon-maskable-512.png', outDir),
  makeIcon(512, { rounded: false, starSize: 0.24 }),
)
console.log('Generated icons in public/icons/')

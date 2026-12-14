import fs from 'node:fs'

type Size = { width: number; height: number }
export type ImageInfo = Size & { type: 'jpeg' | 'png' | 'webp' }

function jpeg(b: Buffer): Size | null {
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue }
    const m = b[i + 1]
    if (m === 0xff) { i++; continue }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) }
    }
    i += 2 + b.readUInt16BE(i + 2)
  }
  return null
}

function png(b: Buffer): Size | null {
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
}

function webp(b: Buffer): Size | null {
  const kind = b.toString('ascii', 12, 16)
  if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
  if (kind === 'VP8L') {
    return {
      width: 1 + (((b[22] & 0x3f) << 8) | b[21]),
      height: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)),
    }
  }
  if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
  return null
}

// Detects the real format from the file content (not from its name) and reads its size
export function imageInfo(b: Buffer): ImageInfo | null {
  try {
    if (b.length < 32) return null
    let type: ImageInfo['type'] | null = null
    let size: Size | null = null
    if (b[0] === 0xff && b[1] === 0xd8) {
      type = 'jpeg'
      size = jpeg(b)
    } else if (b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') {
      type = 'png'
      size = png(b)
    } else if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      type = 'webp'
      size = webp(b)
    }
    if (!type || !size || size.width < 1 || size.height < 1) return null
    return { type, ...size }
  } catch {
    return null
  }
}

export function readSize(file: string): Size | null {
  try {
    const info = imageInfo(fs.readFileSync(file))
    return info ? { width: info.width, height: info.height } : null
  } catch {
    return null
  }
}
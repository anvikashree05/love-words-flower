
import * as THREE from 'three'

const FONT_PX = 150
const CELL = 256
const PAD = 24
const ATLAS_W = 4096

// Optical size adjustments for different writing systems.
const SIZE = {
  latin: 1.18,
  greek: 1.06,
  urdu: 0.78,
  jp: 0.95,
  kr: 0.95,
  sc: 0.95,
  tc: 0.95,
  arabic: 1.1,
  hebrew: 1.05,
}

export function buildAtlas(phrases, stacks) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    throw new Error('Could not create the text atlas canvas.')
  }

  const maxTextWidth = ATLAS_W - PAD * 2

  // Measure and fit every phrase into its atlas cell.
  const measured = phrases.map((p) => {
    let px = FONT_PX * (SIZE[p.font] || 1)
    let m

    for (let i = 0; i < 12; i++) {
      ctx.font = `600 ${px}px ${stacks[p.font] || 'serif'}`
      ctx.direction = p.rtl ? 'rtl' : 'ltr'

      m = ctx.measureText(p.text)

      const inkHeight =
        (m.actualBoundingBoxAscent || px * 0.75) +
        (m.actualBoundingBoxDescent || px * 0.25)

      const inkWidth =
        (m.actualBoundingBoxLeft || 0) +
        (m.actualBoundingBoxRight || m.width)

      if (
        inkHeight <= CELL - PAD * 2 &&
        inkWidth <= maxTextWidth
      ) {
        break
      }

      const heightScale = (CELL - PAD * 2) / inkHeight
      const widthScale = maxTextWidth / inkWidth

      px *= Math.min(heightScale, widthScale, 0.92)
    }

    ctx.font = `600 ${px}px ${stacks[p.font] || 'serif'}`
    m = ctx.measureText(p.text)

    const inkWidth = Math.max(
      1,
      Math.ceil(
        (m.actualBoundingBoxLeft || 0) +
        (m.actualBoundingBoxRight || m.width)
      )
    )

    return {
      ...p,
      px,
      width: inkWidth + PAD * 2,
    }
  })

  // Pack phrases into horizontal shelves.
  let x = 0
  let y = 0
  let shelfHeight = CELL

  for (const e of measured) {
    if (x + e.width > ATLAS_W) {
      x = 0
      y += shelfHeight
      shelfHeight = CELL
    }

    e.x = x
    e.y = y

    x += e.width
  }

  const H = THREE.MathUtils.ceilPowerOfTwo(y + shelfHeight)

  canvas.width = ATLAS_W
  canvas.height = H

  ctx.clearRect(0, 0, ATLAS_W, H)
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'alphabetic'

  // Render each phrase into its cell.
  const entries = measured.map((e, i) => {
    ctx.font = `600 ${e.px}px ${stacks[e.font] || 'serif'}`
    ctx.direction = e.rtl ? 'rtl' : 'ltr'
    ctx.textAlign = 'left'

    const m = ctx.measureText(e.text)

    const ascent = m.actualBoundingBoxAscent || e.px * 0.75
    const descent = m.actualBoundingBoxDescent || e.px * 0.25

    const baseline =
      e.y + (CELL + ascent - descent) / 2

    const textX = e.x + PAD + (m.actualBoundingBoxLeft || 0)

    ctx.fillText(
      e.text,
      textX,
      baseline,
      maxTextWidth
    )

    return {
      id: i,
      lang: e.lang,
      text: e.text,
      aspect: e.width / CELL,
      uv: [
        e.x / ATLAS_W,
        1 - (e.y + CELL) / H,
        (e.x + e.width) / ATLAS_W,
        1 - e.y / H,
      ],
    }
  })

  // High-quality texture filtering.
  const texture = new THREE.CanvasTexture(canvas)

  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 8
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true

  return {
    texture,
    entries,
    canvas,
  }
}

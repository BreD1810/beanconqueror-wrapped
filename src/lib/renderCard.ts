// Share-card rendering: model -> self-contained SVG, then SVG -> PNG download.
//
// This is the only module that touches the DOM or canvas for sharing, mirroring
// `readZip.ts` as an I/O boundary. The SVG is built as a string so the layout
// stays testable in jsdom; rasterisation is best-effort and falls back to the
// SVG file when a browser cannot produce a PNG.

import type { ShareCardModel } from '../domain/shareCard'

const CARD_WIDTH = 1080
const CARD_HEIGHT = 1350
const FONT_STACK = 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif'

// Palette is duplicated here (not read from CSS variables) because the exported
// SVG must render on its own, outside the app's stylesheet.
const COLORS = {
  background: '#1b120c',
  backgroundAlt: '#2a1a10',
  accent: '#e0a15e',
  text: '#f6efe6',
  muted: '#cbb5a1',
  rule: '#493123',
}

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => XML_ENTITIES[character] ?? character)
}

function text(
  value: string,
  x: number,
  y: number,
  options: {
    size: number
    weight?: number
    fill?: string
    italic?: boolean
    spacing?: number
  },
): string {
  const attributes = [
    `x="${x}"`,
    `y="${y}"`,
    'text-anchor="middle"',
    `font-family="${FONT_STACK}"`,
    `font-size="${options.size}"`,
    `fill="${options.fill ?? COLORS.text}"`,
    options.weight ? `font-weight="${options.weight}"` : '',
    options.italic ? 'font-style="italic"' : '',
    options.spacing ? `letter-spacing="${options.spacing}"` : '',
  ]
    .filter(Boolean)
    .join(' ')

  return `<text ${attributes}>${escapeXml(value)}</text>`
}

/**
 * Render the share-card model as a fixed 1080x1350 SVG string.
 *
 * No external images, fonts, or stylesheets are referenced, so the SVG can be
 * turned into a canvas image without tainting it.
 */
export function cardToSvg(model: ShareCardModel): string {
  // Up to four headline entries form a balanced grid: four stack as 2x2,
  // three sit on one row, and the rating's absence simply leaves a shorter row.
  const columns = model.headline.length > 3 ? 2 : Math.max(model.headline.length, 1)
  const rows = Math.ceil(model.headline.length / columns)
  const gridTop = 450
  const rowHeight = 190
  const cellWidth = 900 / columns
  const gridLeft = 90

  const headline = model.headline
    .map((entry, index) => {
      const column = index % columns
      const row = Math.floor(index / columns)
      const x = gridLeft + cellWidth * column + cellWidth / 2
      const y = gridTop + row * rowHeight
      return [
        text(entry.value, x, y, {
          size: 72,
          weight: 700,
          fill: COLORS.accent,
        }),
        text(entry.label.toUpperCase(), x, y + 48, {
          size: 24,
          fill: COLORS.muted,
          spacing: 3,
        }),
      ].join('')
    })
    .join('')

  const favouriteTop = gridTop + rows * rowHeight + 60
  const favourites: string[] = []

  if (model.topBean) {
    favourites.push(
      text('TOP BEAN', 540, favouriteTop, {
        size: 22,
        fill: COLORS.muted,
        spacing: 3,
      }),
      text(model.topBean, 540, favouriteTop + 48, { size: 38, weight: 600 }),
    )
  }

  if (model.topMethod) {
    const y = model.topBean ? favouriteTop + 138 : favouriteTop
    favourites.push(
      text('TOP METHOD', 540, y, {
        size: 22,
        fill: COLORS.muted,
        spacing: 3,
      }),
      text(model.topMethod, 540, y + 48, { size: 38, weight: 600 }),
    )
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-label="${escapeXml(`${model.title}, ${model.periodLabel}`)}">`,
    `<defs><linearGradient id="card-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${COLORS.backgroundAlt}"/><stop offset="100%" stop-color="${COLORS.background}"/></linearGradient></defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#card-bg)"/>`,
    `<rect width="${CARD_WIDTH}" height="14" fill="${COLORS.accent}"/>`,
    text(model.title, 540, 150, { size: 62, weight: 700 }),
    text(model.periodLabel, 540, 218, {
      size: 34,
      fill: COLORS.accent,
      spacing: 6,
    }),
    text(model.persona, 540, 300, {
      size: 40,
      italic: true,
      fill: COLORS.muted,
    }),
    `<rect x="440" y="340" width="200" height="3" rx="1.5" fill="${COLORS.accent}"/>`,
    headline,
    favourites.join(''),
    `<line x1="90" y1="1200" x2="990" y2="1200" stroke="${COLORS.rule}" stroke-width="2"/>`,
    text(model.footer, 540, 1268, { size: 28, fill: COLORS.muted }),
    '</svg>',
  ].join('')
}

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load the rendered card'))
    image.src = source
  })
}

async function rasterize(svg: string): Promise<Blob> {
  const image = await loadImage(svgDataUri(svg))
  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT

  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable')

  context.drawImage(image, 0, 0, CARD_WIDTH, CARD_HEIGHT)

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png')
  })
  if (!blob) throw new Error('Could not encode the card as a PNG')

  return blob
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Give the browser a tick to start the download before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/**
 * Download the card as a PNG.
 *
 * If the browser cannot rasterise (or `toBlob` returns null), the SVG is
 * downloaded instead so the user still gets a shareable file.
 */
export async function downloadCard(model: ShareCardModel, filename: string): Promise<void> {
  const svg = cardToSvg(model)

  try {
    saveBlob(await rasterize(svg), filename)
  } catch {
    const svgFilename = filename.replace(/\.png$/i, '.svg')
    saveBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), svgFilename)
  }
}

import React from 'react'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import sharp from 'sharp'
import type { Deck, DeckSlide } from '@/lib/instagram/deck'
import { slideCount } from '@/lib/instagram/deck'

/** Instagram's tallest feed shape the publishing API accepts: 4:5. */
export const SLIDE_W = 1080
export const SLIDE_H = 1350

const CREAM = '#FBF7F1'
const NAVY = '#13263D'
const ORANGE = '#E8650A'
const GREY = '#5B6B7D'
const RULE = '#E7DFD3'
const SANS = 'Inter, RupeeSans'
const SERIF = 'Serif, RupeeSerif'

type FontDef = { name: string; data: Buffer; weight: 400 | 600 | 700 | 800; style: 'normal' }
let fontsPromise: Promise<FontDef[]> | null = null

/** Inter and Source Serif 4 (the article font), with Noto Devanagari for the rupee sign. */
function loadFonts(): Promise<FontDef[]> {
  if (!fontsPromise) {
    const dir = path.join(process.cwd(), 'src/lib/instagram/fonts')
    const files: [string, string, FontDef['weight']][] = []
    for (const w of [400, 600, 700, 800] as const) {
      files.push(['Inter', `inter-latin-${w}-normal.woff`, w], ['Inter', `inter-latin-ext-${w}-normal.woff`, w])
    }
    files.push(['Serif', 'source-serif-4-latin-700-normal.woff', 700], ['Serif', 'source-serif-4-latin-ext-700-normal.woff', 700])
    // Inter and Source Serif have no ₹; these Noto files supply it so nothing is fetched at render time
    for (const w of [400, 600, 700, 800] as const) files.push(['RupeeSans', `noto-sans-devanagari-devanagari-${w}-normal.woff`, w])
    files.push(['RupeeSerif', 'noto-serif-devanagari-devanagari-700-normal.woff', 700])
    fontsPromise = Promise.all(
      files.map(async ([name, file, weight]) => ({ name, data: await readFile(path.join(dir, file)), weight, style: 'normal' as const })),
    ).catch((err) => {
      fontsPromise = null
      throw err
    })
  }
  return fontsPromise
}

const by = (len: number, steps: [number, number][], last: number) => steps.find(([max]) => len <= max)?.[1] ?? last

function Brand({ dark }: { dark?: boolean }) {
  return (
    <div style={{ display: 'flex', fontFamily: SANS, fontWeight: 800, fontSize: 32, color: dark ? '#FFFFFF' : NAVY }}>
      <span>India</span>
      <span style={{ color: ORANGE }}>Property</span>
      <span>Talk</span>
    </div>
  )
}

function Frame({ children, right, page, total, footRight, dark }: { children: React.ReactNode; right: string; page: number; total: number; footRight: string; dark?: boolean }) {
  return (
    <div
      style={{
        width: SLIDE_W, height: SLIDE_H, display: 'flex', flexDirection: 'column', position: 'relative',
        background: dark ? NAVY : CREAM, color: dark ? '#FFFFFF' : NAVY, fontFamily: SANS, padding: '96px 88px 0',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Brand dark={dark} />
        <div style={{ display: 'flex', fontSize: 28, fontWeight: 600, letterSpacing: 1.5, color: dark ? '#AFC0D3' : GREY, textTransform: 'uppercase' }}>{right}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>{children}</div>
      <div
        style={{
          position: 'absolute', left: 88, right: 88, bottom: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          fontSize: 28, color: dark ? '#AFC0D3' : GREY, borderTop: `2px solid ${dark ? '#2B4563' : '#E3DACE'}`, paddingTop: 28,
        }}
      >
        <div style={{ display: 'flex', fontWeight: 600 }}>{`${page} / ${total}`}</div>
        <div style={{ display: 'flex', fontWeight: 700, color: dark ? '#AFC0D3' : NAVY }}>{footRight}</div>
      </div>
    </div>
  )
}

function Cover({ deck, total }: { deck: Deck; total: number }) {
  const hasNumber = Boolean(deck.number)
  const titleSize = hasNumber ? by(deck.title.length, [[50, 88], [80, 76]], 66) : by(deck.title.length, [[40, 112], [70, 98], [100, 86]], 76)
  const parts = deck.number.match(/^([\d.,₹%+–-]+)\s*(.*)$/)
  const bigText = parts ? parts[1] : deck.number
  const smallText = parts ? parts[2] : ''
  const bigSize = by(bigText.length, [[3, 300], [6, 220], [9, 160]], 120)
  return (
    <Frame right={deck.date} page={1} total={total} footRight="Swipe for the full story ›">
      {deck.kicker ? (
        <div style={{ display: 'flex', marginTop: 70 }}>
          <div style={{ display: 'flex', borderTop: `6px solid ${ORANGE}`, paddingTop: 22, fontSize: 28, fontWeight: 700, letterSpacing: 4, color: ORANGE, textTransform: 'uppercase' }}>
            {deck.kicker}
          </div>
        </div>
      ) : null}
      {hasNumber ? (
        <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 40, fontFamily: SERIF, fontWeight: 700, color: ORANGE, lineHeight: 1 }}>
          <span style={{ fontSize: bigSize, letterSpacing: -6 }}>{bigText}</span>
          {smallText ? <span style={{ fontSize: Math.round(bigSize * 0.37), color: NAVY, marginLeft: 18 }}>{smallText}</span> : null}
        </div>
      ) : null}
      <div style={{ display: 'flex', marginTop: hasNumber ? 34 : 60, fontFamily: SERIF, fontWeight: 700, fontSize: titleSize, lineHeight: 1.08 }}>{deck.title}</div>
    </Frame>
  )
}

function Fact({ deck, slide, page, total }: { deck: Deck; slide: DeckSlide; page: number; total: number }) {
  const pointChars = slide.points.reduce((n, p) => n + p.label.length + p.text.length, 0)
  const labelled = slide.points.some((p) => p.label)
  const textSize = labelled ? by(pointChars, [[260, 42], [380, 38], [480, 35]], 32) : by(pointChars, [[300, 46], [420, 42], [540, 38]], 34)
  const labelSize = Math.round(textSize * 1.4)
  const onlyHeading = slide.points.length === 0
  const headSize = onlyHeading ? by(slide.heading.length, [[60, 84], [110, 74], [170, 66], [240, 58]], 52) : by(slide.heading.length, [[40, 72], [75, 62]], 54)
  return (
    <Frame right={slide.tag || deck.kicker} page={page} total={total} footRight="›">
      {slide.heading ? (
        <div style={{ display: 'flex', marginTop: onlyHeading ? 120 : 40, fontFamily: SERIF, fontWeight: 700, fontSize: headSize, lineHeight: 1.12 }}>{slide.heading}</div>
      ) : null}
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: slide.heading ? 36 : 60 }}>
        {slide.points.map((p, i) => (
          <div
            key={i}
            style={{
              display: 'flex', flexDirection: 'column', padding: '28px 0',
              borderBottom: i < slide.points.length - 1 ? `2px solid ${RULE}` : 'none',
            }}
          >
            {p.label ? (
              <div style={{ display: 'flex', fontFamily: SERIF, fontWeight: 700, color: ORANGE, fontSize: labelSize, lineHeight: 1.1, marginBottom: 8 }}>{p.label}</div>
            ) : null}
            <div style={{ display: 'flex', fontSize: textSize, lineHeight: 1.38, color: '#22344A' }}>{p.text}</div>
          </div>
        ))}
      </div>
    </Frame>
  )
}

function Closing({ deck, total }: { deck: Deck; total: number }) {
  const qSize = by(deck.question.length, [[60, 86], [100, 74], [150, 62]], 54)
  return (
    <Frame right="Your take" page={total} total={total} footRight="indiapropertytalk.com" dark>
      <div style={{ display: 'flex', marginTop: 60, fontFamily: SERIF, fontWeight: 700, fontSize: qSize, lineHeight: 1.12 }}>{deck.question}</div>
      {deck.questionNote ? <div style={{ display: 'flex', marginTop: 34, fontSize: 40, lineHeight: 1.45, color: '#D9E3EE' }}>{deck.questionNote}</div> : null}
      <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: 70, background: ORANGE, color: '#FFFFFF', borderRadius: 22, padding: '44px 48px', fontSize: 42, lineHeight: 1.4, fontWeight: 600 }}>
        <span>Full story and real buyer discussions:&nbsp;</span>
        <span style={{ fontWeight: 800 }}>link in bio</span>
      </div>
      <div style={{ display: 'flex', marginTop: 50, fontSize: 36, color: '#AFC0D3' }}>@indiapropertytalk · Real buyers. Real reviews.</div>
    </Frame>
  )
}

/** Renders slide n (1-based) of a deck as a JPEG, the only image type Instagram's API accepts. */
export async function renderSlide(deck: Deck, n: number): Promise<Buffer> {
  const total = slideCount(deck)
  if (!Number.isInteger(n) || n < 1 || n > total) throw new Error('No such slide')
  const node =
    n === 1 ? <Cover deck={deck} total={total} /> : n === total ? <Closing deck={deck} total={total} /> : <Fact deck={deck} slide={deck.slides[n - 2]} page={n} total={total} />
  const fonts = await loadFonts()
  const png = Buffer.from(await new ImageResponse(node, { width: SLIDE_W, height: SLIDE_H, fonts }).arrayBuffer())
  return sharp(png).flatten({ background: CREAM }).jpeg({ quality: 90, mozjpeg: true }).toBuffer()
}

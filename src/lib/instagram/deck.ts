/**
 * Instagram carousel decks for news articles (Dec 2026).
 *
 * A deck is written as plain text in Admin > News so it can be pasted from a draft:
 *
 *   cover-kicker: Hyderabad · Land auction
 *   cover-number: 0 bids
 *   cover-title: Prime HMDA plots at Kokapet and Moosapet go unsold
 *
 *   # What happened | Not one developer bid in the 27 Nov e-auction
 *   ₹120 cr / acre | Base price for 4.59 acres in the Neopolis layout, Kokapet
 *   ₹99 cr / acre | Base price for 3.15 acres of the Moosapet truck park land
 *
 *   question: Is ₹100 crore an acre too much for Hyderabad land right now?
 *   question-note: Tell us in the comments.
 *
 *   caption:
 *   Everything after this line is the Instagram caption.
 *
 * Slides: a cover, 1 to 3 fact slides, and a closing question slide (3 to 5 images in all).
 */

export interface DeckPoint {
  label: string
  text: string
}

export interface DeckSlide {
  tag: string
  heading: string
  points: DeckPoint[]
}

export interface Deck {
  kicker: string
  number: string
  title: string
  date: string
  slides: DeckSlide[]
  question: string
  questionNote: string
  caption: string
}

export interface DeckArticle {
  title: string
  summary: string
  body: string
  categoryLabel: string
  cityName: string | null
  publishedAt: Date | null
}

export const MAX_FACT_SLIDES = 3
export const MAX_POINTS = 3
/** Instagram caps a caption at 2,200 characters and a post at 5 hashtags. */
export const MAX_CAPTION = 2200
export const MAX_HASHTAGS = 5

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

function cut(s: string, max: number): string {
  const t = clean(s)
  if (t.length <= max) return t
  const at = t.lastIndexOf(' ', max - 1)
  return t.slice(0, at > max * 0.6 ? at : max - 1).replace(/[\s,;:.–-]+$/, '') + '…'
}

/** "27 NOV 2026" in India time. */
export function deckDate(d: Date | null): string {
  return (d ?? new Date())
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
    .toUpperCase()
}

/** Keeps a caption inside Instagram's limits: 2,200 characters and at most 5 hashtags. */
export function tidyCaption(caption: string): string {
  let seen = 0
  const out = caption
    .replace(/\r/g, '')
    .replace(/#[\p{L}\p{N}_]+/gu, (tag) => (++seen <= MAX_HASHTAGS ? tag : ''))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return out.length > MAX_CAPTION ? out.slice(0, MAX_CAPTION - 1).trimEnd() + '…' : out
}

function hashtag(words: string): string {
  return '#' + words.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('')
}

/** Paragraphs of the article body, without the "CITY:" dateline and markdown markers. */
function paragraphs(body: string): string[] {
  return body
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/^#+\s*/, '').replace(/[*_`>]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'))
    .map(clean)
    .filter((p) => p.length > 30)
    .map((p, i) => (i === 0 ? p.replace(/^[A-Z][A-Z .&-]{1,40}:\s*/, '') : p))
}

function firstSentence(p: string): string {
  const m = p.match(/^(.{40,}?[.!?])(\s|$)/)
  return m ? m[1] : p
}

/** A deck built from the article alone, used when the editor did not write one. */
export function autoDeck(a: DeckArticle): Deck {
  const paras = paragraphs(a.body)
  const points = paras.slice(0, 6).map((p) => ({ label: '', text: cut(firstSentence(p), 200) }))
  const slides: DeckSlide[] = []
  if (points.length) slides.push({ tag: 'What happened', heading: cut(a.summary, 300), points: [] })
  for (let i = 0; i < points.length && slides.length < MAX_FACT_SLIDES; i += MAX_POINTS) {
    slides.push({ tag: i === 0 ? 'The details' : 'Also worth knowing', heading: '', points: points.slice(i, i + MAX_POINTS) })
  }
  if (!slides.length) slides.push({ tag: 'In short', heading: cut(a.summary, 300), points: [] })

  const tags = [a.cityName ? hashtag(`${a.cityName} real estate`) : '', a.cityName ? hashtag(`${a.cityName} property`) : '', '#RealEstateIndia', '#PropertyNews', '#HomeBuyers']
    .filter(Boolean)
    .slice(0, MAX_HASHTAGS)
  const question = 'What do you make of this? Tell us in the comments.'
  return {
    kicker: [a.cityName, a.categoryLabel].filter(Boolean).join(' · '),
    number: '',
    title: cut(a.title, 120),
    date: deckDate(a.publishedAt),
    slides,
    question,
    questionNote: 'Send this to someone who is buying a home.',
    caption: tidyCaption(`${a.summary}\n\n${question}\n\nFull story: link in bio\n\n${tags.join(' ')}`),
  }
}

/** Reads the text an editor wrote. Anything missing is filled in from the article. */
export function parseDeck(text: string, a: DeckArticle): Deck {
  const auto = autoDeck(a)
  const deck: Deck = { ...auto, slides: [], number: '' }
  const lines = text.replace(/\r/g, '').split('\n')
  let current: DeckSlide | null = null
  let captionLines: string[] | null = null

  for (const raw of lines) {
    if (captionLines) { captionLines.push(raw); continue }
    const line = raw.trim()
    if (!line) continue
    const field = line.match(/^(cover-kicker|cover-number|cover-title|question|question-note|caption)\s*:\s*(.*)$/i)
    if (field) {
      const key = field[1].toLowerCase()
      const value = clean(field[2])
      current = null
      if (key === 'caption') { captionLines = value ? [value] : []; continue }
      if (key === 'cover-kicker') deck.kicker = value
      if (key === 'cover-number') deck.number = value
      if (key === 'cover-title' && value) deck.title = value
      if (key === 'question' && value) deck.question = value
      if (key === 'question-note') deck.questionNote = value
      continue
    }
    if (line.startsWith('#')) {
      if (deck.slides.length >= MAX_FACT_SLIDES) { current = null; continue }
      const [tag, ...rest] = line.replace(/^#+\s*/, '').split('|')
      current = { tag: clean(tag), heading: clean(rest.join('|')), points: [] }
      deck.slides.push(current)
      continue
    }
    if (current && current.points.length < MAX_POINTS) {
      const body = line.replace(/^[-•*]\s*/, '')
      const bar = body.indexOf('|')
      current.points.push(bar >= 0 ? { label: clean(body.slice(0, bar)), text: clean(body.slice(bar + 1)) } : { label: '', text: clean(body) })
    }
  }

  if (!deck.slides.length) deck.slides = auto.slides
  if (captionLines && captionLines.join('\n').trim()) deck.caption = tidyCaption(captionLines.join('\n'))
  return deck
}

/** Writes a deck back as editable text (used to pre-fill the editor). */
export function deckToText(d: Deck): string {
  const out = [`cover-kicker: ${d.kicker}`, `cover-number: ${d.number}`, `cover-title: ${d.title}`, '']
  for (const s of d.slides) {
    out.push(`# ${s.tag} | ${s.heading}`)
    for (const p of s.points) out.push(p.label ? `${p.label} | ${p.text}` : p.text)
    out.push('')
  }
  out.push(`question: ${d.question}`, `question-note: ${d.questionNote}`, '', 'caption:', d.caption)
  return out.join('\n')
}

export function slideCount(d: Deck): number {
  return d.slides.length + 2
}

import { NEWS_CATEGORIES } from '@/lib/newsCategories'

export interface NewsInput {
  title: string
  summary: string
  body: string
  category: string
  cityId: string | null
  imageUrl: string | null
  imageAlt: string | null
  sources: string | null
  authorName: string
  isPublished: boolean
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Checks what the admin form sent. Returns the cleaned fields or a message for the editor. */
export function parseNewsInput(raw: unknown): { ok: true; data: NewsInput } | { ok: false; error: string } {
  const b = (raw ?? {}) as Record<string, unknown>
  const title = str(b.title).replace(/\s+/g, ' ')
  const summary = str(b.summary).replace(/\s+/g, ' ')
  const body = str(b.body)
  const category = str(b.category)
  const imageUrl = str(b.imageUrl)
  const authorName = str(b.authorName).replace(/\s+/g, ' ')

  if (title.length < 15 || title.length > 140) return { ok: false, error: 'Headline must be 15 to 140 characters.' }
  if (summary.length < 40 || summary.length > 300) return { ok: false, error: 'Summary must be 40 to 300 characters.' }
  if (body.length < 300) return { ok: false, error: 'The article is too short. Write at least 300 characters.' }
  if (body.length > 60000) return { ok: false, error: 'The article is too long (60,000 characters at most).' }
  if (!NEWS_CATEGORIES.some((c) => c.slug === category)) return { ok: false, error: 'Pick a section.' }
  if (imageUrl && !/^https:\/\/res\.cloudinary\.com\//.test(imageUrl)) return { ok: false, error: 'Upload the photo with the uploader.' }
  if (authorName.length < 2 || authorName.length > 80) return { ok: false, error: 'Add the author name for the byline.' }

  return {
    ok: true,
    data: {
      title,
      summary,
      body,
      category,
      cityId: str(b.cityId) || null,
      imageUrl: imageUrl || null,
      imageAlt: str(b.imageAlt).slice(0, 200) || null,
      sources: str(b.sources).slice(0, 4000) || null,
      authorName,
      isPublished: b.isPublished === true,
    },
  }
}

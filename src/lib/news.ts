import { slugify } from '@/lib/utils/slugify'
import { prisma } from '@/lib/prisma'

export { NEWS_CATEGORIES, getNewsCategory, type NewsCategory } from '@/lib/newsCategories'

export const NEWS_PAGE_SIZE = 15

/** Google News sitemaps list only articles from the last two days. */
export const NEWS_SITEMAP_WINDOW_MS = 2 * 24 * 60 * 60 * 1000

export interface NewsListItem {
  id: string
  slug: string
  title: string
  summary: string
  category: string
  imageUrl: string | null
  imageAlt: string | null
  authorName: string
  publishedAt: Date
  city: { name: string; slug: string } | null
  commentCount: number
}

const listSelect = {
  id: true, slug: true, title: true, summary: true, category: true, imageUrl: true, imageAlt: true,
  authorName: true, publishedAt: true, city: { select: { name: true, slug: true } },
  _count: { select: { comments: { where: { isDeleted: false, isHidden: false } } } },
} as const

/** Published articles, newest first. Returns [] if the news table does not exist yet. */
export async function getLatestNews(opts: { take: number; skip?: number; category?: string; excludeId?: string; cityId?: string }): Promise<NewsListItem[]> {
  try {
    const rows = await prisma.newsArticle.findMany({
      where: {
        isPublished: true,
        publishedAt: { not: null, lte: new Date() },
        ...(opts.category ? { category: opts.category } : {}),
        ...(opts.cityId ? { cityId: opts.cityId } : {}),
        ...(opts.excludeId ? { id: { not: opts.excludeId } } : {}),
      },
      orderBy: { publishedAt: 'desc' },
      take: opts.take,
      skip: opts.skip ?? 0,
      select: listSelect,
    })
    return rows.map(({ _count, ...r }) => ({ ...r, publishedAt: r.publishedAt!, commentCount: _count.comments }))
  } catch (err) {
    console.error('[news] list failed:', err)
    return []
  }
}

export async function countPublishedNews(): Promise<number> {
  try {
    return await prisma.newsArticle.count({ where: { isPublished: true, publishedAt: { not: null, lte: new Date() } } })
  } catch {
    return 0
  }
}

/** A URL slug from the headline, made unique by adding -2, -3... */
export async function uniqueNewsSlug(title: string, ignoreId?: string): Promise<string> {
  const base = slugify(title).slice(0, 80).replace(/-+$/, '') || 'article'
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    const taken = await prisma.newsArticle.findUnique({ where: { slug }, select: { id: true } })
    if (!taken || taken.id === ignoreId) return slug
  }
  return `${base}-${Date.now().toString(36)}`
}

/** Sources box: one per line, either "Name | https://link", "https://link" or plain text. */
export function parseSources(text: string | null): { label: string; url: string | null }[] {
  if (!text) return []
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [a, b] = line.split('|').map((s) => s.trim())
      if (b && /^https?:\/\//i.test(b)) return { label: a || b, url: b }
      if (/^https?:\/\/\S+$/i.test(a)) return { label: a.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''), url: a }
      return { label: line, url: null }
    })
}

/** Rough reading time for the byline. */
export function readingMinutes(body: string): number {
  return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200))
}

/** "10 Dec 2026, 11:20 pm IST": articles show a date and time in India time. */
export function formatNewsDate(d: Date): string {
  return `${d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })} IST`
}

export function formatNewsDay(d: Date): string {
  return d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })
}

export function safeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

export function escapeXml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

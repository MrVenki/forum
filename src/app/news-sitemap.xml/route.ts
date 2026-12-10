import { prisma } from '@/lib/prisma'
import { NEWS_SITEMAP_WINDOW_MS, escapeXml } from '@/lib/news'
import { SITE_CONFIG } from '@/lib/constants/config'

export const dynamic = 'force-dynamic'

/**
 * Google News sitemap: only articles published in the last two days, as Google asks.
 * Older articles stay in the main sitemap.xml.
 */
export async function GET() {
  let rows: { slug: string; title: string; publishedAt: Date | null }[] = []
  try {
    rows = await prisma.newsArticle.findMany({
      where: { isPublished: true, publishedAt: { gte: new Date(Date.now() - NEWS_SITEMAP_WINDOW_MS), lte: new Date() } },
      orderBy: { publishedAt: 'desc' },
      take: 1000,
      select: { slug: true, title: true, publishedAt: true },
    })
  } catch {
    rows = []
  }
  const base = SITE_CONFIG.url
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${rows
  .map(
    (r) => `<url>
<loc>${base}/news/${escapeXml(r.slug)}</loc>
<news:news>
<news:publication><news:name>${escapeXml(SITE_CONFIG.name)}</news:name><news:language>en</news:language></news:publication>
<news:publication_date>${r.publishedAt!.toISOString()}</news:publication_date>
<news:title>${escapeXml(r.title)}</news:title>
</news:news>
</url>`,
  )
  .join('\n')}
</urlset>`
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } })
}

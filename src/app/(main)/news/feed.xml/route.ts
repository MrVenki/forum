import { getLatestNews, escapeXml, getNewsCategory } from '@/lib/news'
import { SITE_CONFIG } from '@/lib/constants/config'

export const revalidate = 600

/** RSS 2.0 feed of the latest 30 articles. */
export async function GET() {
  const items = await getLatestNews({ take: 30 })
  const base = SITE_CONFIG.url
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${escapeXml(`${SITE_CONFIG.name}: Real estate news`)}</title>
<link>${base}/news</link>
<atom:link href="${base}/news/feed.xml" rel="self" type="application/rss+xml"/>
<description>Indian real estate news from ${escapeXml(SITE_CONFIG.name)}</description>
<language>en-in</language>
${items[0] ? `<lastBuildDate>${items[0].publishedAt.toUTCString()}</lastBuildDate>` : ''}
${items
  .map(
    (i) => `<item>
<title>${escapeXml(i.title)}</title>
<link>${base}/news/${i.slug}</link>
<guid isPermaLink="true">${base}/news/${i.slug}</guid>
<pubDate>${i.publishedAt.toUTCString()}</pubDate>
<dc:creator>${escapeXml(i.authorName)}</dc:creator>
<category>${escapeXml(getNewsCategory(i.category).label)}</category>
<description>${escapeXml(i.summary)}</description>
</item>`,
  )
  .join('\n')}
</channel>
</rss>`
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })
}

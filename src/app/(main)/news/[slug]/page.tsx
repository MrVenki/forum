import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Breadcrumbs } from '@/components/layout/Breadcrumbs'
import { ArticleView, type ArticleData } from '@/components/news/ArticleView'
import { NewsEngagement } from '@/components/news/NewsEngagement'
import { getNewsComments, getNewsReactionCounts } from '@/lib/newsComments'
import { moderatorEditedIds } from '@/lib/adminEdit'
import { getLatestNews, getNewsCategory, safeJsonLd } from '@/lib/news'
import { SITE_CONFIG } from '@/lib/constants/config'

export const revalidate = 300
export const dynamicParams = true

// Nothing is pre-built; each article is rendered on first visit and then cached.
export function generateStaticParams() {
  return []
}

interface Props {
  params: Promise<{ slug: string }>
}

const getArticle = cache(async (slug: string): Promise<(ArticleData & { publishedAt: Date; cityId: string | null }) | null> => {
  try {
    const a = await prisma.newsArticle.findFirst({
      where: { slug, isPublished: true, publishedAt: { not: null, lte: new Date() } },
      include: { city: { select: { name: true, slug: true } } },
    })
    return a ? { ...a, publishedAt: a.publishedAt! } : null
  } catch (err) {
    console.error('[news] article lookup failed:', err)
    return null
  }
})

const absolute = (u: string) => (u.startsWith('http') ? u : `${SITE_CONFIG.url}${u}`)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const a = await getArticle(slug)
  if (!a) return { title: 'Article not found', robots: { index: false } }
  const url = `${SITE_CONFIG.url}/news/${a.slug}`
  const image = absolute(a.imageUrl || SITE_CONFIG.ogImage)
  return {
    title: a.title,
    description: a.summary.slice(0, 160),
    alternates: { canonical: url },
    authors: [{ name: a.authorName, url: `${SITE_CONFIG.url}/about` }],
    // Large image previews in Google Discover and News
    robots: { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: {
      title: a.title,
      description: a.summary,
      url,
      type: 'article',
      publishedTime: a.publishedAt.toISOString(),
      modifiedTime: a.updatedAt.toISOString(),
      authors: [a.authorName],
      section: getNewsCategory(a.category).label,
      images: [{ url: image, alt: a.imageAlt || a.title }],
    },
    twitter: { card: 'summary_large_image', title: a.title, description: a.summary, images: [image] },
  }
}

export default async function NewsArticlePage({ params }: Props) {
  const { slug } = await params
  const a = await getArticle(slug)
  if (!a) notFound()

  const url = `${SITE_CONFIG.url}/news/${a.slug}`
  let more = await getLatestNews({ take: 4, category: a.category, excludeId: a.id })
  if (more.length < 4) {
    const extra = await getLatestNews({ take: 6, excludeId: a.id })
    more = [...more, ...extra.filter((e) => !more.some((m) => m.id === e.id))].slice(0, 4)
  }

  const [comments, reactionCounts] = await Promise.all([getNewsComments(a.id), getNewsReactionCounts(a.id)])
  const edited = await moderatorEditedIds('NEWS_COMMENT', comments.map((c) => ({ id: c.id, values: { content: c.content } })))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    headline: a.title.slice(0, 110),
    description: a.summary,
    image: [absolute(a.imageUrl || SITE_CONFIG.ogImage)],
    datePublished: a.publishedAt.toISOString(),
    dateModified: a.updatedAt.toISOString(),
    articleSection: getNewsCategory(a.category).label,
    inLanguage: 'en-IN',
    commentCount: comments.length,
    ...(a.city ? { contentLocation: { '@type': 'Place', name: a.city.name } } : {}),
    author: [{ '@type': 'Person', name: a.authorName, url: `${SITE_CONFIG.url}/about` }],
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
      logo: { '@type': 'ImageObject', url: `${SITE_CONFIG.url}/icons/icon-512.png` },
    },
  }

  return (
    <div className="container-forum py-6 sm:py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <div className="mx-auto max-w-3xl">
        <Breadcrumbs items={[{ label: 'News', href: '/news' }, { label: a.title.length > 48 ? `${a.title.slice(0, 45).trimEnd()}…` : a.title }]} />
      </div>
      <ArticleView
        article={a}
        more={more}
        shareUrl={url}
        commentCount={comments.length}
        engagement={<NewsEngagement articleId={a.id} initialComments={comments} initialCounts={reactionCounts} editedIds={[...edited]} />}
      />
    </div>
  )
}

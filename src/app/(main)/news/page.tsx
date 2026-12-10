import type { Metadata } from 'next'
import Link from 'next/link'
import { Newspaper, Rss } from 'lucide-react'
import { Breadcrumbs } from '@/components/layout/Breadcrumbs'
import { NewsRow } from '@/components/news/NewsBits'
import { NEWS_CATEGORIES, NEWS_PAGE_SIZE, countPublishedNews, getLatestNews } from '@/lib/news'
import { SITE_CONFIG } from '@/lib/constants/config'
import { cn } from '@/lib/utils/cn'

export const revalidate = 300

interface Props {
  searchParams: Promise<{ section?: string; page?: string }>
}

function parse(sp: Awaited<Props['searchParams']>) {
  const category = NEWS_CATEGORIES.find((c) => c.slug === sp.section)
  const page = Math.max(1, Math.min(200, parseInt(sp.page || '1', 10) || 1))
  return { category, page }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { category, page } = parse(await searchParams)
  const total = await countPublishedNews()
  const title = category ? `${category.label}: Real Estate News` : 'Real Estate News India'
  return {
    title,
    description: 'Indian real estate news from IndiaPropertyTalk: possession delays, RERA orders, home loan rates and what buyers are saying about projects in their city.',
    alternates: {
      canonical: `${SITE_CONFIG.url}/news`,
      types: { 'application/rss+xml': `${SITE_CONFIG.url}/news/feed.xml` },
    },
    // Section filters, later pages and an empty news page stay out of search results
    robots: category || page > 1 || total === 0 ? { index: false, follow: true } : undefined,
    openGraph: { title, url: `${SITE_CONFIG.url}/news`, type: 'website' },
  }
}

export default async function NewsPage({ searchParams }: Props) {
  const { category, page } = parse(await searchParams)
  const rows = await getLatestNews({ take: NEWS_PAGE_SIZE + 1, skip: (page - 1) * NEWS_PAGE_SIZE, category: category?.slug })
  const hasMore = rows.length > NEWS_PAGE_SIZE
  const shown = rows.slice(0, NEWS_PAGE_SIZE)

  const href = (next: { section?: string; page?: number }) => {
    const q = new URLSearchParams()
    const section = 'section' in next ? next.section : category?.slug
    if (section) q.set('section', section)
    if (next.page && next.page > 1) q.set('page', String(next.page))
    const s = q.toString()
    return s ? `/news?${s}` : '/news'
  }
  const pill = (on: boolean) =>
    cn('shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors', on ? 'border-saffron-500 bg-saffron-50 text-saffron-700' : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50')

  return (
    <div className="container-forum py-6 sm:py-8">
      <Breadcrumbs items={category ? [{ label: 'News', href: '/news' }, { label: category.label }] : [{ label: 'News' }]} />
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-bold text-navy-500 sm:text-3xl">
            <Newspaper className="h-7 w-7 text-saffron-500" /> Real estate news
          </h1>
          <p className="mt-1 max-w-2xl text-neutral-600">
            {category ? category.desc : 'Original reporting on Indian property: what buyers report on our forum, RERA and policy changes, home loans and city markets.'}
          </p>
        </div>
        <Link href="/news/feed.xml" className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-neutral-500 hover:text-saffron-600 sm:self-auto">
          <Rss className="h-4 w-4" /> RSS feed
        </Link>
      </div>

      <div className="mt-5 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href={href({ section: undefined })} className={pill(!category)}>All news</Link>
        {NEWS_CATEGORIES.map((c) => (
          <Link key={c.slug} href={href({ section: c.slug })} className={pill(category?.slug === c.slug)}>{c.label}</Link>
        ))}
      </div>

      <div className="card-base mt-4 overflow-hidden">
        {shown.length > 0 ? (
          <div className="divide-y divide-neutral-100">
            {shown.map((n) => <NewsRow key={n.id} item={n} />)}
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="font-heading text-lg font-bold text-navy-500">No news here yet</p>
            <p className="mt-1 text-sm text-neutral-500">Our first stories are on the way. Meanwhile, see what buyers are asking.</p>
            <Link href="/community" className="btn-primary mt-4">Visit the community</Link>
          </div>
        )}
      </div>

      {(page > 1 || hasMore) && (
        <div className="mt-4 flex justify-between">
          {page > 1 ? <Link href={href({ page: page - 1 })} className="btn-secondary">← Newer</Link> : <span />}
          {hasMore && <Link href={href({ page: page + 1 })} className="btn-secondary">Older →</Link>}
        </div>
      )}

      <p className="mt-6 text-xs text-neutral-500">
        News on IndiaPropertyTalk is written by our editors. <Link href="/about" className="underline hover:text-saffron-600">Who we are</Link> · <Link href="/contact" className="underline hover:text-saffron-600">Send a tip or correction</Link>
      </p>
    </div>
  )
}

import Link from 'next/link'
import type { ReactNode } from 'react'
import Image from 'next/image'
import { Clock, MapPin, MessageSquare } from 'lucide-react'
import { NewsBody, NewsCategoryChip, NewsRow } from '@/components/news/NewsBits'
import { AdminEditLink } from '@/components/admin/AdminEditLink'
import { NewsShareBar } from '@/components/news/NewsShareBar'
import { newsSerif } from '@/lib/newsFont'
import { formatNewsDate, parseSources, readingMinutes, type NewsListItem } from '@/lib/news'

export interface ArticleData {
  id: string
  slug: string
  title: string
  summary: string
  body: string
  category: string
  imageUrl: string | null
  imageAlt: string | null
  sources: string | null
  authorName: string
  publishedAt: Date | null
  updatedAt: Date
  city: { name: string; slug: string } | null
}

/** Updates within 10 minutes of publishing are treated as part of publishing. */
export function wasUpdated(a: { publishedAt: Date | null; updatedAt: Date }) {
  return Boolean(a.publishedAt && a.updatedAt.getTime() - a.publishedAt.getTime() > 10 * 60 * 1000)
}

/**
 * The article as readers see it. `shareUrl` turns on the share buttons, and `engagement`
 * (reactions and comments) goes under the sources; the admin preview passes neither.
 */
export function ArticleView({ article, more = [], shareUrl, engagement, commentCount = 0 }: {
  article: ArticleData
  more?: NewsListItem[]
  shareUrl?: string
  engagement?: ReactNode
  commentCount?: number
}) {
  const sources = parseSources(article.sources)
  const published = article.publishedAt
  return (
    <>
      <article className={`${newsSerif.variable} mx-auto mt-4 max-w-3xl`}>
        <div className="flex flex-wrap items-center gap-2">
          <NewsCategoryChip slug={article.category} link />
          {article.city && (
            <Link href={`/${article.city.slug}`} className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-saffron-600">
              <MapPin className="h-3 w-3" /> {article.city.name}
            </Link>
          )}
          <AdminEditLink href={`/admin/news/${article.id}`} />
        </div>
        <h1 className="mt-3 font-heading text-[26px] font-bold leading-tight text-navy-500 sm:text-4xl">{article.title}</h1>
        <p className="mt-4 rounded-r-lg border-l-4 border-saffron-500 bg-saffron-50 py-3 pl-4 pr-3 text-[17px] font-medium leading-relaxed text-navy-500 sm:text-lg">{article.summary}</p>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-neutral-200 py-3 text-sm text-neutral-600">
          <span>
            By <Link href="/about" rel="author" className="font-semibold text-navy-500 hover:text-saffron-600">{article.authorName}</Link>
          </span>
          {published ? (
            <span>
              Published <time dateTime={published.toISOString()}>{formatNewsDate(published)}</time>
            </span>
          ) : (
            <span className="font-semibold text-amber-700">Draft, not published</span>
          )}
          {wasUpdated(article) && (
            <span>
              Updated <time dateTime={article.updatedAt.toISOString()}>{formatNewsDate(article.updatedAt)}</time>
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-neutral-500"><Clock className="h-3.5 w-3.5" /> {readingMinutes(article.body)} min read</span>
          {engagement && (
            <a href="#comments" className="inline-flex items-center gap-1 text-neutral-500 hover:text-saffron-600">
              <MessageSquare className="h-3.5 w-3.5" /> {commentCount === 0 ? 'Comment' : `${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`}
            </a>
          )}
        </div>
        {shareUrl && <NewsShareBar url={shareUrl} title={article.title} compact className="mt-3" />}

        {article.imageUrl && (
          <figure className="mt-5">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-neutral-100">
              <Image src={article.imageUrl} alt={article.imageAlt || article.title} fill priority sizes="(max-width: 768px) 100vw, 768px" className="object-cover" />
            </div>
            {article.imageAlt && <figcaption className="mt-1.5 text-xs text-neutral-500">{article.imageAlt}</figcaption>}
          </figure>
        )}

        <div className="mt-6">
          <NewsBody body={article.body} />
        </div>

        {sources.length > 0 && (
          <section className="mt-8 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:p-5">
            <h2 className="font-heading text-base font-bold text-navy-500">Sources</h2>
            <ul className="mt-2 space-y-1 text-sm text-neutral-700">
              {sources.map((s, i) => (
                <li key={i} className="break-words">
                  {s.url ? <a href={s.url} target="_blank" rel="noopener" className="text-saffron-600 underline underline-offset-2 hover:text-saffron-700">{s.label}</a> : s.label}
                </li>
              ))}
            </ul>
          </section>
        )}

        {engagement}
        {shareUrl && (
          <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
            <p className="mb-2 text-sm text-neutral-600">Know someone buying a home? Send them this story.</p>
            <NewsShareBar url={shareUrl} title={article.title} />
          </div>
        )}

        <section className="mt-6 rounded-xl border border-teal/20 bg-teal-light/60 p-4 sm:p-5">
          <p className="font-heading font-bold text-navy-500">Have something to add?</p>
          <p className="mt-1 text-sm text-neutral-600">
            Ask buyers and residents on the forum{article.city ? <> or read reviews of projects in {article.city.name}</> : null}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/community/ask" className="btn-primary text-sm"><MessageSquare className="h-4 w-4" /> Ask the community</Link>
            {article.city && <Link href={`/${article.city.slug}`} className="btn-secondary text-sm">{article.city.name} projects</Link>}
          </div>
        </section>

        <p className="mt-6 text-xs text-neutral-500">
          IndiaPropertyTalk news is written by our editors. Found a mistake? <Link href="/contact" className="underline hover:text-saffron-600">Tell us</Link> and we will correct it.
        </p>
      </article>

      {more.length > 0 && (
        <section className="mx-auto mt-10 max-w-3xl">
          <h2 className="mb-3 font-heading text-lg font-bold text-navy-500">More real estate news</h2>
          <div className="card-base divide-y divide-neutral-100 overflow-hidden">
            {more.map((m) => <NewsRow key={m.id} item={m} headingLevel="h3" />)}
          </div>
        </section>
      )}
    </>
  )
}

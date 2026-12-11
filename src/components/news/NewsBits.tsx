import Link from 'next/link'
import Image from 'next/image'
import { Fragment, type ReactNode } from 'react'
import { MapPin, MessageSquare } from 'lucide-react'
import { formatNewsDay, getNewsCategory, type NewsListItem } from '@/lib/news'

export function NewsCategoryChip({ slug, link = false }: { slug: string; link?: boolean }) {
  const c = getNewsCategory(slug)
  const cls = 'inline-flex items-center rounded-full bg-saffron-50 px-2.5 py-0.5 text-xs font-semibold text-saffron-700'
  return link ? <Link href={`/news?section=${c.slug}`} className={`${cls} hover:bg-saffron-100`}>{c.label}</Link> : <span className={cls}>{c.label}</span>
}

/** One article in a list: headline, summary, byline and an optional photo. */
export function NewsRow({ item, headingLevel = 'h2' }: { item: NewsListItem; headingLevel?: 'h2' | 'h3' }) {
  const Heading = headingLevel
  return (
    <Link href={`/news/${item.slug}`} className="flex gap-4 px-4 py-4 transition-colors hover:bg-neutral-50 sm:px-5">
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <NewsCategoryChip slug={item.category} />
          {item.city && (
            <span className="inline-flex items-center gap-1 text-xs text-neutral-500"><MapPin className="h-3 w-3" /> {item.city.name}</span>
          )}
        </div>
        <Heading className="font-heading text-[17px] font-bold leading-snug text-navy-500 sm:text-lg">{item.title}</Heading>
        <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{item.summary}</p>
        <p className="mt-2 text-xs text-neutral-500">
          {item.authorName} · <time dateTime={item.publishedAt.toISOString()}>{formatNewsDay(item.publishedAt)}</time>
          {item.commentCount > 0 && (
            <span className="ml-2 inline-flex items-center gap-1 align-middle"><MessageSquare className="h-3 w-3" /> {item.commentCount}</span>
          )}
        </p>
      </div>
      {item.imageUrl && (
        <div className="relative hidden h-24 w-36 shrink-0 overflow-hidden rounded-lg bg-neutral-100 sm:block">
          <Image src={item.imageUrl} alt={item.imageAlt || ''} fill sizes="144px" className="object-cover" />
        </div>
      )}
    </Link>
  )
}

/** **bold** and [text](https://link) inside one line of an article. Everything else is plain text. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[1]) out.push(<strong key={k++}>{m[1]}</strong>)
    else {
      const href = m[3]
      const internal = href.startsWith('/') || /^https?:\/\/(www\.)?indiapropertytalk\.com/i.test(href)
      out.push(
        internal ? (
          <Link key={k++} href={href.replace(/^https?:\/\/(www\.)?indiapropertytalk\.com/i, '') || '/'} className="font-medium text-saffron-600 underline underline-offset-2 hover:text-saffron-700">{m[2]}</Link>
        ) : (
          <a key={k++} href={href} target="_blank" rel="noopener" className="font-medium text-saffron-600 underline underline-offset-2 hover:text-saffron-700">{m[2]}</a>
        ),
      )
    }
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/**
 * The article text. Editors write plain text: a blank line starts a new paragraph,
 * "## " starts a sub-heading, "- " starts a bullet, "> " a quote. No HTML is ever rendered.
 */
export function NewsBody({ body }: { body: string }) {
  const blocks = body.replace(/\r\n/g, '\n').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  return (
    <div className="space-y-5 font-news text-[18px] leading-[1.7] text-neutral-900 sm:text-[19px]">
      {blocks.map((block, i) => {
        if (block.startsWith('## ')) return <h2 key={i} className="pt-3 font-heading text-[21px] font-bold leading-snug text-navy-500 sm:text-2xl">{block.slice(3).trim()}</h2>
        if (block.startsWith('### ')) return <h3 key={i} className="pt-2 font-heading text-lg font-bold leading-snug text-navy-500">{block.slice(4).trim()}</h3>
        const lines = block.split('\n').map((l) => l.trim())
        if (lines.every((l) => /^[-*] /.test(l))) {
          return <ul key={i} className="list-disc space-y-2 pl-6 marker:text-saffron-500">{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>
        }
        if (lines.every((l) => /^\d+[.)] /.test(l))) {
          return <ol key={i} className="list-decimal space-y-2 pl-6 marker:font-sans marker:font-semibold marker:text-saffron-600">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+[.)] /, ''))}</li>)}</ol>
        }
        if (lines.every((l) => l.startsWith('>'))) {
          return <blockquote key={i} className="border-l-4 border-saffron-300 bg-saffron-50/50 py-2 pl-4 pr-2 italic text-neutral-700">{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l.replace(/^>\s?/, ''))}</Fragment>)}</blockquote>
        }
        // A newspaper dateline ("CHENNAI:") at the very start is set in bold small caps, as print papers do.
        const dateline = i === 0 ? /^([A-Z][A-Z .'-]{1,30}):\s+/.exec(lines[0]) : null
        if (dateline) lines[0] = lines[0].slice(dateline[0].length)
        return (
          <p key={i}>
            {dateline && <span className="mr-1.5 font-sans text-[0.8em] font-bold uppercase tracking-wide text-navy-500">{dateline[1]}:</span>}
            {lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}
          </p>
        )
      })}
    </div>
  )
}

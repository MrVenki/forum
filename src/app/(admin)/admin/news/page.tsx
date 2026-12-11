import Link from 'next/link'
import { Plus } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { formatNewsDate, getNewsCategory } from '@/lib/news'

export const revalidate = 0

export default async function AdminNewsPage() {
  let rows: { id: string; slug: string; title: string; category: string; authorName: string; isPublished: boolean; publishedAt: Date | null; updatedAt: Date }[] = []
  let error = ''
  const openReports = await prisma.communityReport.count({ where: { targetType: 'NEWS_COMMENT', isResolved: false } }).catch(() => 0)
  try {
    rows = await prisma.newsArticle.findMany({
      orderBy: [{ updatedAt: 'desc' }],
      take: 200,
      select: { id: true, slug: true, title: true, category: true, authorName: true, isPublished: true, publishedAt: true, updatedAt: true },
    })
  } catch (err) {
    error = err instanceof Error ? err.message : 'The news table is not available yet.'
  }

  return (
    <div className="space-y-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-500">Real estate news</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-500">
            Write original stories: findings from forum reviews, RERA orders you read yourself, your analysis of the market.
            Do not copy or reword other news sites; Google treats that as spam.{' '}
            <Link href="/news" className="text-saffron-600 hover:underline">Open the news page</Link>
          </p>
          {error && <p className="mt-2 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>
        <div className="flex gap-2">
          <Link href="/admin/news/comments" className="btn-secondary">Comments{openReports > 0 ? ` (${openReports} reported)` : ''}</Link>
          <Link href="/admin/news/new" className="btn-primary"><Plus className="h-4 w-4" /> Write an article</Link>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-neutral-500">No articles yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="px-4 py-2.5">Headline</th>
                <th className="hidden px-4 py-2.5 md:table-cell">Section</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/news/${r.id}`} className="font-semibold text-navy-500 hover:text-saffron-600">{r.title}</Link>
                    <p className="mt-0.5 text-xs text-neutral-500">{r.authorName} · edited {formatNewsDate(r.updatedAt)}</p>
                  </td>
                  <td className="hidden px-4 py-3 text-neutral-600 md:table-cell">{getNewsCategory(r.category).label}</td>
                  <td className="px-4 py-3">
                    {r.isPublished ? (
                      <Link href={`/news/${r.slug}`} target="_blank" className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 hover:underline">Live</Link>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">Draft</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

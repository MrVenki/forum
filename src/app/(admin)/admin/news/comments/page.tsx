import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { NewsCommentsModeration, type NewsModItem } from '@/components/admin/NewsCommentsModeration'

export const revalidate = 0

const name = (u: { name: string | null; username: string | null }) => (u.username ? `@${u.username}` : u.name || 'Member')

export default async function AdminNewsCommentsPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams
  let flagged: NewsModItem[] = []
  let recent: NewsModItem[] = []
  let editItems: NewsModItem[] = []
  let error = ''
  try {
    const reports = await prisma.communityReport.findMany({ where: { targetType: 'NEWS_COMMENT', isResolved: false }, select: { targetId: true, reason: true } })
    const byId = new Map<string, Map<string, number>>()
    for (const r of reports) {
      const m = byId.get(r.targetId) ?? new Map<string, number>()
      m.set(r.reason, (m.get(r.reason) ?? 0) + 1)
      byId.set(r.targetId, m)
    }
    const reportsFor = (id: string) => [...(byId.get(id) ?? new Map<string, number>())].map(([reason, count]) => ({ reason, count }))
    const include = { user: { select: { name: true, username: true } }, article: { select: { slug: true, title: true } } } as const
    type Row = Awaited<ReturnType<typeof prisma.newsComment.findMany<{ include: typeof include }>>>[number]
    const toItem = (c: Row): NewsModItem => ({
      id: c.id,
      articleSlug: c.article.slug,
      articleTitle: c.article.title,
      text: c.content,
      author: name(c.user),
      createdAt: c.createdAt.toISOString(),
      isHidden: c.isHidden,
      reports: reportsFor(c.id),
    })

    const [flaggedRows, recentRows] = await Promise.all([
      prisma.newsComment.findMany({ where: { isDeleted: false, OR: [{ isHidden: true }, { id: { in: [...byId.keys()] } }] }, include, orderBy: { createdAt: 'desc' } }),
      prisma.newsComment.findMany({ where: { isDeleted: false, isHidden: false }, include, orderBy: { createdAt: 'desc' }, take: 100 }),
    ])
    flagged = flaggedRows.map(toItem)
    recent = recentRows.map(toItem)
    if (edit) {
      const one = await prisma.newsComment.findUnique({ where: { id: edit }, include })
      if (one && !one.isDeleted) editItems = [toItem(one)]
    }
  } catch (err) {
    error = err instanceof Error ? err.message : 'The news comment tables are not available yet.'
  }

  return (
    <div className="space-y-8 p-4 sm:p-8">
      <div>
        <Link href="/admin/news" className="text-sm text-neutral-500 hover:text-saffron-600">← All articles</Link>
        <h1 className="mt-1 font-heading text-2xl font-bold text-navy-500">News comments</h1>
        <p className="mt-1 text-sm text-neutral-500">Three reports from different members hide a comment until you restore or delete it.</p>
        {error && <p className="mt-2 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
      {editItems.length > 0 && (
        <section>
          <h2 className="mb-3 font-heading text-lg font-bold text-navy-500">Edit this comment</h2>
          <NewsCommentsModeration items={editItems} startEditing />
        </section>
      )}
      <section>
        <h2 className="mb-3 font-heading text-lg font-bold text-navy-500">Reported or hidden ({flagged.length})</h2>
        {flagged.length === 0 ? <p className="text-sm text-neutral-500">Nothing needs review.</p> : <NewsCommentsModeration items={flagged} />}
      </section>
      <section>
        <h2 className="mb-3 font-heading text-lg font-bold text-navy-500">Latest comments</h2>
        {recent.length === 0 ? <p className="text-sm text-neutral-500">No comments yet.</p> : <NewsCommentsModeration items={recent} />}
      </section>
    </div>
  )
}

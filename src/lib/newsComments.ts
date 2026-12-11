import { prisma } from '@/lib/prisma'
import { NEWS_REACTIONS } from '@/lib/newsCategories'

export interface NewsCommentItem {
  id: string
  parentId: string | null
  content: string
  helpfulCount: number
  createdAt: string
  user: { id: string; name: string | null; username: string | null }
}

/** Visible comments on an article, oldest first. Replies under a hidden comment are hidden with it. */
export async function getNewsComments(articleId: string): Promise<NewsCommentItem[]> {
  try {
    const rows = await prisma.newsComment.findMany({
      where: { articleId, isDeleted: false, isHidden: false },
      orderBy: { createdAt: 'asc' },
      select: { id: true, parentId: true, content: true, helpfulCount: true, createdAt: true, user: { select: { id: true, name: true, username: true } } },
    })
    const top = new Set(rows.filter((r) => !r.parentId).map((r) => r.id))
    return rows.filter((r) => !r.parentId || top.has(r.parentId)).map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
  } catch (err) {
    console.error('[news] comments lookup failed:', err)
    return []
  }
}

/** Reaction counts for an article, in the order the buttons show. */
export async function getNewsReactionCounts(articleId: string): Promise<Record<string, number>> {
  const counts: Record<string, number> = Object.fromEntries(NEWS_REACTIONS.map((r) => [r.key, 0]))
  try {
    const rows = await prisma.newsReaction.groupBy({ by: ['reaction'], where: { articleId }, _count: { _all: true } })
    for (const r of rows) if (r.reaction in counts) counts[r.reaction] = r._count._all
  } catch {
    // tables not created yet
  }
  return counts
}

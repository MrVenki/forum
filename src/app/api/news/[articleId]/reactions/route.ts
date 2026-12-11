import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { checkRateLimit } from '@/lib/rateLimit'
import { NEWS_REACTIONS } from '@/lib/newsCategories'
import { getNewsReactionCounts } from '@/lib/newsComments'

type Params = { params: Promise<{ articleId: string }> }

/** GET — this reader's reaction and which comments they marked helpful. */
export async function GET(_req: NextRequest, { params }: Params) {
  const { articleId } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ mine: null, helpful: [] })
  try {
    const [mine, likes] = await Promise.all([
      prisma.newsReaction.findUnique({ where: { articleId_userId: { articleId, userId: session.user.id } }, select: { reaction: true } }),
      prisma.newsCommentLike.findMany({ where: { userId: session.user.id, comment: { articleId } }, select: { commentId: true } }),
    ])
    return NextResponse.json({ mine: mine?.reaction ?? null, helpful: likes.map((l) => l.commentId) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ mine: null, helpful: [] })
  }
}

/** POST { reaction } — set, change or (same reaction again) remove this reader's reaction. */
export async function POST(req: NextRequest, { params }: Params) {
  const { articleId } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Sign in to react.' }, { status: 401 })
  if (!checkRateLimit(`news-react:${session.user.id}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many reactions. Please wait a little.' }, { status: 429 })
  }
  const { reaction } = await req.json().catch(() => ({}))
  if (!NEWS_REACTIONS.some((r) => r.key === reaction)) return NextResponse.json({ error: 'Unknown reaction' }, { status: 400 })

  const article = await prisma.newsArticle.findFirst({ where: { id: articleId, isPublished: true }, select: { id: true, slug: true } })
  if (!article) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const key = { articleId_userId: { articleId: article.id, userId: session.user.id } }
  const existing = await prisma.newsReaction.findUnique({ where: key, select: { reaction: true } })
  let mine: string | null = reaction
  if (existing?.reaction === reaction) {
    await prisma.newsReaction.delete({ where: key })
    mine = null
  } else {
    await prisma.newsReaction.upsert({ where: key, create: { articleId: article.id, userId: session.user.id, reaction }, update: { reaction } })
  }
  revalidatePath(`/news/${article.slug}`)
  return NextResponse.json({ mine, counts: await getNewsReactionCounts(article.id) })
}

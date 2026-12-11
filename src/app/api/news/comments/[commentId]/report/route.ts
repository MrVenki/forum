import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { checkRateLimit } from '@/lib/rateLimit'
import { REPORTS_TO_HIDE } from '@/lib/community'

type Params = { params: Promise<{ commentId: string }> }
const REASONS = ['spam', 'promotion', 'abusive', 'false', 'other']

/**
 * POST { reason } — report a news comment. Reports go in the community reports table with
 * targetType NEWS_COMMENT; three open reports hide the comment until an admin reviews it.
 */
export async function POST(req: NextRequest, { params }: Params) {
  const { commentId } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Sign in to report.' }, { status: 401 })
  if (!checkRateLimit(`community-report:${session.user.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many reports. Please wait a little.' }, { status: 429 })
  }
  const { reason } = await req.json().catch(() => ({}))
  if (!REASONS.includes(reason)) return NextResponse.json({ error: 'Pick a reason.' }, { status: 400 })

  const comment = await prisma.newsComment.findFirst({ where: { id: commentId, isDeleted: false }, select: { userId: true, article: { select: { slug: true } } } })
  if (!comment) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (comment.userId === session.user.id) return NextResponse.json({ error: 'You cannot report your own comment.' }, { status: 400 })

  const targetType = 'NEWS_COMMENT'
  await prisma.communityReport.upsert({
    where: { userId_targetType_targetId: { userId: session.user.id, targetType, targetId: commentId } },
    create: { userId: session.user.id, targetType, targetId: commentId, reason },
    update: { reason, isResolved: false },
  })
  const open = await prisma.communityReport.count({ where: { targetType, targetId: commentId, isResolved: false } })
  if (open >= REPORTS_TO_HIDE) {
    await prisma.newsComment.update({ where: { id: commentId }, data: { isHidden: true } })
    revalidatePath(`/news/${comment.article.slug}`)
  }
  return NextResponse.json({ ok: true })
}

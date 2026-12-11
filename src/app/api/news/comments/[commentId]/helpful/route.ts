import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { checkRateLimit } from '@/lib/rateLimit'

type Params = { params: Promise<{ commentId: string }> }

/** POST — mark a comment helpful, or take the mark back. */
export async function POST(_req: NextRequest, { params }: Params) {
  const { commentId } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Sign in to vote.' }, { status: 401 })
  if (!checkRateLimit(`news-helpful:${session.user.id}`, 100, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many votes. Please wait a little.' }, { status: 429 })
  }
  const comment = await prisma.newsComment.findFirst({ where: { id: commentId, isDeleted: false, isHidden: false }, select: { id: true, userId: true } })
  if (!comment) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (comment.userId === session.user.id) return NextResponse.json({ error: 'You cannot vote on your own comment.' }, { status: 400 })

  const key = { commentId_userId: { commentId, userId: session.user.id } }
  const existing = await prisma.newsCommentLike.findUnique({ where: key, select: { id: true } })
  if (existing) await prisma.newsCommentLike.delete({ where: key })
  else await prisma.newsCommentLike.create({ data: { commentId, userId: session.user.id } })
  const helpfulCount = await prisma.newsCommentLike.count({ where: { commentId } })
  await prisma.newsComment.update({ where: { id: commentId }, data: { helpfulCount } })
  return NextResponse.json({ voted: !existing, helpfulCount })
}

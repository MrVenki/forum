import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getAdmin, logEdits } from '@/lib/adminEdit'

type Params = { params: Promise<{ commentId: string }> }

/** PATCH { action: 'hide' | 'restore' | 'delete' } or { content } — admin moderation of a news comment. */
export async function PATCH(req: NextRequest, { params }: Params) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { commentId } = await params
  const comment = await prisma.newsComment.findUnique({ where: { id: commentId }, include: { article: { select: { slug: true, title: true } } } })
  if (!comment) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  if (typeof body.content === 'string') {
    const content = body.content.trim()
    if (content.length < 10) return NextResponse.json({ error: 'At least 10 characters.' }, { status: 400 })
    await prisma.newsComment.update({ where: { id: commentId }, data: { content } })
    await logEdits(admin, { type: 'NEWS_COMMENT', id: commentId, label: `Comment on ${comment.article.title}`, url: `/news/${comment.article.slug}` }, comment, { content })
  } else if (body.action === 'hide' || body.action === 'restore' || body.action === 'delete') {
    const data = body.action === 'hide' ? { isHidden: true } : body.action === 'restore' ? { isHidden: false } : { isDeleted: true }
    await prisma.newsComment.update({ where: { id: commentId }, data })
    // Reviewing a comment closes its open reports
    await prisma.communityReport.updateMany({ where: { targetType: 'NEWS_COMMENT', targetId: commentId, isResolved: false }, data: { isResolved: true } })
  } else {
    return NextResponse.json({ error: 'Nothing to do' }, { status: 400 })
  }
  revalidatePath(`/news/${comment.article.slug}`)
  return NextResponse.json({ ok: true })
}

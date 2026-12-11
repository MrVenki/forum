import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { isEmailVerificationEnabled } from '@/lib/features'
import { sendAdminNewCommentAlert } from '@/lib/email'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'
import { verifyTurnstile } from '@/lib/turnstile'
import { checkContentRules, createReplySchema } from '@/lib/community'

type Params = { params: Promise<{ articleId: string }> }

/** POST — comment on a news article, or reply to a comment. */
export async function POST(req: NextRequest, { params }: Params) {
  const { articleId } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Sign in to comment.' }, { status: 401 })
  if (isEmailVerificationEnabled() && !session.user.emailVerified) {
    return NextResponse.json({ error: 'Please verify your email before commenting.', requiresVerification: true }, { status: 403 })
  }
  // Shares the forum's comment limits: 20 per user and 40 per IP each hour
  if (!checkRateLimit(`comment:${session.user.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'You are posting too frequently. Please wait a little.' }, { status: 429 })
  }
  if (!checkRateLimit(`comment-ip:${getClientIp(req)}`, 40, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests from this IP.' }, { status: 429 })
  }

  const body = await req.json().catch(() => ({}))
  if (!(await verifyTurnstile(body.cfToken))) {
    return NextResponse.json({ error: 'Security check failed. Please try again.' }, { status: 403 })
  }
  const parsed = createReplySchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

  const article = await prisma.newsArticle.findFirst({
    where: { id: articleId, isPublished: true, publishedAt: { not: null, lte: new Date() } },
    select: { id: true, slug: true, title: true, city: { select: { name: true } } },
  })
  if (!article) return NextResponse.json({ error: 'This article is no longer available.' }, { status: 404 })

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { createdAt: true, isActive: true } })
  if (!user || !user.isActive) return NextResponse.json({ error: 'Your account cannot post right now.' }, { status: 403 })
  const ruleError = checkContentRules(parsed.data.content, user.createdAt)
  if (ruleError) return NextResponse.json({ error: ruleError }, { status: 400 })

  // Replies nest one level: a reply to a reply hangs under the same top-level comment
  let parentId: string | null = null
  if (parsed.data.parentId) {
    const parent = await prisma.newsComment.findFirst({
      where: { id: parsed.data.parentId, articleId: article.id, isDeleted: false },
      select: { id: true, parentId: true },
    })
    if (!parent) return NextResponse.json({ error: 'That comment is no longer available.' }, { status: 400 })
    parentId = parent.parentId ?? parent.id
  }

  const comment = await prisma.newsComment.create({
    data: { articleId: article.id, userId: session.user.id, parentId, content: parsed.data.content },
    select: { id: true, parentId: true, content: true, helpfulCount: true, createdAt: true, user: { select: { id: true, name: true, username: true } } },
  })
  revalidatePath(`/news/${article.slug}`)

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://indiapropertytalk.com'
  sendAdminNewCommentAlert({
    commenterName: session.user.username ? `@${session.user.username}` : session.user.name || 'A member',
    commentContent: parsed.data.content,
    propertyName: `News: ${article.title}`,
    cityName: article.city?.name ?? 'All India',
    topicUrl: `${siteUrl}/news/${article.slug}#comment-${comment.id}`,
    isReply: Boolean(parentId),
  }).catch((err) => console.error('[news] admin alert failed:', err))

  return NextResponse.json({ ...comment, createdAt: comment.createdAt.toISOString() }, { status: 201 })
}

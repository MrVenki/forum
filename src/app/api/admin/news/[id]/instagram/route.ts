import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getAdmin } from '@/lib/adminEdit'
import { deckToText, slideCount } from '@/lib/instagram/deck'
import { getInstagramPost, instagramConfigured, autopostEnabled, loadDeck, queueArticle, saveDeckText } from '@/lib/instagram/posts'

type Ctx = { params: Promise<{ id: string }> }

async function state(id: string) {
  const loaded = await loadDeck(id)
  if (!loaded) return null
  const post = loaded.post
  return {
    configured: instagramConfigured(),
    autopost: autopostEnabled(),
    text: post?.deck?.trim() ? post.deck : deckToText(loaded.deck),
    custom: Boolean(post?.deck?.trim()),
    slides: slideCount(loaded.deck),
    caption: loaded.deck.caption,
    version: (post?.updatedAt ?? new Date()).getTime(),
    status: post?.status ?? null,
    scheduledFor: post?.scheduledFor ?? null,
    permalink: post?.permalink ?? null,
    error: post?.error ?? null,
    isPublished: loaded.isPublished,
  }
}

/** The article's Instagram slides (as editable text) and posting state. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  const s = await state(id)
  return s ? NextResponse.json(s) : NextResponse.json({ error: 'Not found' }, { status: 404 })
}

/**
 * { text } saves the slide text ("" goes back to automatic slides).
 * { action: 'post' } queues the article to post in a minute (also used to retry a failed post).
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  const article = await prisma.newsArticle.findUnique({ where: { id }, select: { isPublished: true } })
  if (!article) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const b = ((await req.json().catch(() => null)) ?? {}) as { text?: unknown; action?: unknown }

  const post = await getInstagramPost(id)
  if (post?.status === 'posting') return NextResponse.json({ error: 'It is being posted right now. Try again in a minute.' }, { status: 409 })

  if (typeof b.text === 'string') {
    if (post?.status === 'posted') return NextResponse.json({ error: 'Already on Instagram. Edit it in the Instagram app instead.' }, { status: 409 })
    await saveDeckText(id, b.text)
  }
  if (b.action === 'post') {
    if (!instagramConfigured()) return NextResponse.json({ error: 'Instagram is not set up on the server.' }, { status: 400 })
    if (!article.isPublished) return NextResponse.json({ error: 'Publish the article first.' }, { status: 400 })
    if (post?.status === 'posted') return NextResponse.json({ error: 'This article is already on Instagram.' }, { status: 409 })
    await queueArticle(id, new Date(Date.now() + 30 * 1000))
  }
  if (b.action === 'reset') {
    // Back to automatic slides (only before posting)
    if (post?.status === 'posted') return NextResponse.json({ error: 'Already on Instagram.' }, { status: 409 })
    await saveDeckText(id, null)
  }
  return NextResponse.json(await state(id))
}

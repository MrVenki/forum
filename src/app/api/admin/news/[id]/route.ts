import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getAdmin } from '@/lib/adminEdit'
import { uniqueNewsSlug } from '@/lib/news'
import { parseNewsInput } from '@/lib/newsInput'
import { pingIndexNow } from '@/lib/indexnow'
import { SITE_CONFIG } from '@/lib/constants/config'
import { onArticlePublished } from '@/lib/instagram/posts'

type Ctx = { params: Promise<{ id: string }> }

/** Saves changes to an article. Its web address is fixed once it has been published. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  const existing = await prisma.newsArticle.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = parseNewsInput(await req.json().catch(() => null))
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const d = parsed.data
  if (d.cityId && !(await prisma.city.findUnique({ where: { id: d.cityId }, select: { id: true } }))) {
    return NextResponse.json({ error: 'That city was not found.' }, { status: 400 })
  }

  // A draft that was never published follows its headline; a published address never changes
  const slug = existing.publishedAt ? existing.slug : await uniqueNewsSlug(d.title, existing.id)
  const publishedAt = existing.publishedAt ?? (d.isPublished ? new Date() : null)
  const article = await prisma.newsArticle.update({
    where: { id },
    data: { ...d, slug, publishedAt },
    select: { id: true, slug: true, isPublished: true },
  })

  revalidatePath('/news')
  revalidatePath(`/news/${existing.slug}`)
  if (slug !== existing.slug) revalidatePath(`/news/${slug}`)
  if (article.isPublished) await pingIndexNow([`${SITE_CONFIG.url}/news/${article.slug}`])
  // Only the first publish goes to Instagram; later edits never post again
  if (article.isPublished && !existing.publishedAt) await onArticlePublished(article.id)
  return NextResponse.json(article)
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  const existing = await prisma.newsArticle.findUnique({ where: { id }, select: { slug: true } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await prisma.newsArticle.delete({ where: { id } })
  revalidatePath('/news')
  revalidatePath(`/news/${existing.slug}`)
  return NextResponse.json({ success: true })
}

import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getAdmin } from '@/lib/adminEdit'
import { uniqueNewsSlug } from '@/lib/news'
import { parseNewsInput } from '@/lib/newsInput'
import { pingIndexNow } from '@/lib/indexnow'
import { SITE_CONFIG } from '@/lib/constants/config'
import { onArticlePublished } from '@/lib/instagram/posts'

/** Creates a news article (draft or published). Admins and moderators only. */
export async function POST(req: NextRequest) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const parsed = parseNewsInput(await req.json().catch(() => null))
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const d = parsed.data
  if (d.cityId && !(await prisma.city.findUnique({ where: { id: d.cityId }, select: { id: true } }))) {
    return NextResponse.json({ error: 'That city was not found.' }, { status: 400 })
  }

  const slug = await uniqueNewsSlug(d.title)
  const article = await prisma.newsArticle.create({
    data: { ...d, slug, authorId: admin.id, publishedAt: d.isPublished ? new Date() : null },
    select: { id: true, slug: true, isPublished: true },
  })
  if (article.isPublished) {
    revalidatePath('/news')
    await pingIndexNow([`${SITE_CONFIG.url}/news/${article.slug}`])
    await onArticlePublished(article.id)
  }
  return NextResponse.json(article)
}

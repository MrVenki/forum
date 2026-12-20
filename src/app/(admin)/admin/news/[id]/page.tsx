import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { NewsEditor } from '@/components/admin/NewsEditor'
import { InstagramPanel } from '@/components/admin/InstagramPanel'

export const revalidate = 0

export default async function EditNewsArticlePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params
  const { saved } = await searchParams
  const a = await prisma.newsArticle.findUnique({ where: { id } }).catch(() => null)
  if (!a) notFound()
  const cities = await prisma.city.findMany({ where: { OR: [{ isActive: true }, { id: a.cityId ?? '' }] }, orderBy: { name: 'asc' }, select: { id: true, name: true } }).catch(() => [])
  return (
    <div className="space-y-5 p-4 sm:p-8">
      <div>
        <Link href="/admin/news" className="text-sm text-neutral-500 hover:text-saffron-600">← All articles</Link>
        <h1 className="mt-1 font-heading text-2xl font-bold text-navy-500">Edit article</h1>
      </div>
      <NewsEditor
        cities={cities}
        notice={saved === 'published' ? 'Published.' : saved === 'draft' ? 'Draft saved.' : ''}
        initial={{
          id: a.id,
          slug: a.slug,
          title: a.title,
          summary: a.summary,
          body: a.body,
          category: a.category,
          cityId: a.cityId ?? '',
          imageUrl: a.imageUrl ?? '',
          imageAlt: a.imageAlt ?? '',
          sources: a.sources ?? '',
          authorName: a.authorName,
          isPublished: a.isPublished,
          wasPublished: Boolean(a.publishedAt),
        }}
      />
      <InstagramPanel articleId={a.id} />
    </div>
  )
}

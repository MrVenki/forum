import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { ArticleView } from '@/components/news/ArticleView'

export const revalidate = 0
export const metadata: Metadata = { robots: { index: false, follow: false } }

/** How a draft will look on the site. Admins only (the admin layout checks). */
export default async function PreviewNewsArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const a = await prisma.newsArticle.findUnique({ where: { id }, include: { city: { select: { name: true, slug: true } } } }).catch(() => null)
  if (!a) notFound()
  return (
    <div className="bg-white p-4 sm:p-8">
      <p className="mx-auto max-w-3xl rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">
        Preview. {a.isPublished ? 'This article is live.' : 'Readers cannot see this draft yet.'}{' '}
        <Link href={`/admin/news/${a.id}`} className="font-semibold underline">Back to editing</Link>
      </p>
      <ArticleView article={a} />
    </div>
  )
}

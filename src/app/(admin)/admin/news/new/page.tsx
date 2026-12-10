import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getAdmin } from '@/lib/adminEdit'
import { NewsEditor } from '@/components/admin/NewsEditor'

export const revalidate = 0

export default async function NewNewsArticlePage() {
  const admin = await getAdmin()
  const cities = await prisma.city.findMany({ where: { isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }).catch(() => [])
  return (
    <div className="space-y-5 p-4 sm:p-8">
      <div>
        <Link href="/admin/news" className="text-sm text-neutral-500 hover:text-saffron-600">← All articles</Link>
        <h1 className="mt-1 font-heading text-2xl font-bold text-navy-500">Write an article</h1>
      </div>
      <NewsEditor
        cities={cities}
        initial={{ title: '', summary: '', body: '', category: 'forum-data', cityId: '', imageUrl: '', imageAlt: '', sources: '', authorName: admin?.name ?? '', isPublished: false, wasPublished: false }}
      />
    </div>
  )
}

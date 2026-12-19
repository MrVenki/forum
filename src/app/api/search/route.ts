import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'

export async function GET(req: NextRequest) {
  if (!checkRateLimit(`search:${getClientIp(req)}`, 120, 60 * 1000)) {
    return NextResponse.json({ error: 'Too many searches. Please slow down.' }, { status: 429 })
  }
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')?.trim().slice(0, 100)
  const citySlug = searchParams.get('city')
  const page = Math.min(500, Math.max(1, parseInt(searchParams.get('page') || '1') || 1))
  const limit = 15

  if (!q || q.length < 2) return NextResponse.json({ topics: [], total: 0 })

  const where: Record<string, unknown> = {
    isPublished: true,
    OR: [
      { title: { contains: q, mode: 'insensitive' } },
      { propertyName: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { address: { contains: q, mode: 'insensitive' } },
    ],
  }

  if (citySlug) {
    const city = await prisma.city.findUnique({ where: { slug: citySlug }, select: { id: true } })
    if (city) where.cityId = city.id
  }

  const [topics, total] = await Promise.all([
    prisma.topic.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        city: { select: { name: true, slug: true } },
        user: { select: { id: true, name: true, username: true, image: true } },
      },
    }),
    prisma.topic.count({ where }),
  ])

  return NextResponse.json({ topics, total, page, totalPages: Math.ceil(total / limit) })
}

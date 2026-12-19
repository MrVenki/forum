import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'

export async function GET(req: NextRequest) {
  if (!checkRateLimit(`user-search:${getClientIp(req)}`, 60, 60 * 1000)) return NextResponse.json([])
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')?.toLowerCase().trim().slice(0, 30) ?? ''

  if (!q || q.length < 1) return NextResponse.json([])

  const users = await prisma.user.findMany({
    where: {
      username: { startsWith: q, mode: 'insensitive' },
      isActive: true,
    },
    select: { username: true, name: true },
    take: 6,
    orderBy: { username: 'asc' },
  })

  return NextResponse.json(users.filter((u) => u.username))
}

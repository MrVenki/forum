import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'
import { isValidUsernameFormat } from '@/lib/utils/username'

export async function GET(req: NextRequest) {
  if (!checkRateLimit(`check-username:${getClientIp(req)}`, 60, 60 * 1000)) {
    return NextResponse.json({ available: false, error: 'Too many checks. Please wait a moment.' }, { status: 429 })
  }
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')?.toLowerCase().trim()

  if (!q) return NextResponse.json({ available: false, error: 'Missing username' }, { status: 400 })
  if (!isValidUsernameFormat(q)) {
    return NextResponse.json({ available: false, error: 'Invalid format' })
  }

  const existing = await prisma.user.findUnique({ where: { username: q }, select: { id: true } })
  return NextResponse.json({ available: !existing })
}

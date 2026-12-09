import { NextRequest, NextResponse } from 'next/server'
import { searchPlaces } from '@/lib/places'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

/** Search Indian cities and towns for the city picker: GET /api/places?q=moh */
export async function GET(req: NextRequest) {
  if (!checkRateLimit(`places:${getClientIp(req)}`, 300, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 60)
  try {
    return NextResponse.json(await searchPlaces(q))
  } catch {
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}

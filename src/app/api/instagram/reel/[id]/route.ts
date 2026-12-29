import { NextRequest, NextResponse } from 'next/server'
import { reelVideoUrl } from '@/lib/instagram/reels'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

/** The MP4 of a Reel, served from our own address with the right type so Instagram can fetch it. */
export async function GET(req: NextRequest, { params }: Ctx) {
  const url = await reelVideoUrl((await params).id)
  if (!url) return new NextResponse('Not found', { status: 404 })
  const range = req.headers.get('range')
  const file = await fetch(url, { cache: 'no-store', headers: range ? { Range: range } : {} }).catch(() => null)
  if (!file?.ok || !file.body) return new NextResponse('Video not available', { status: 502 })
  const headers = new Headers({ 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' })
  // fetch unpacks compressed replies, so their length would be wrong
  if (!file.headers.get('content-encoding')) {
    for (const h of ['content-length', 'content-range']) {
      const value = file.headers.get(h)
      if (value) headers.set(h, value)
    }
  }
  return new NextResponse(file.body, { status: file.status, headers })
}

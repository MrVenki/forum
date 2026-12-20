import { NextRequest, NextResponse } from 'next/server'
import { getAdmin } from '@/lib/adminEdit'
import { loadDeck } from '@/lib/instagram/posts'
import { renderSlide } from '@/lib/instagram/render'
import { slideCount } from '@/lib/instagram/deck'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ articleId: string; n: string }> }

/**
 * One slide of an article's Instagram carousel as a JPEG. Instagram fetches these while posting,
 * so slides of published articles are public; drafts are visible to admins only (for the preview).
 */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const { articleId, n } = await params
  const page = Number.parseInt(n, 10)
  const loaded = await loadDeck(articleId).catch(() => null)
  if (!loaded) return new NextResponse('Not found', { status: 404 })
  if (!loaded.isPublished && !(await getAdmin())) return new NextResponse('Not found', { status: 404 })
  if (!Number.isInteger(page) || page < 1 || page > slideCount(loaded.deck)) return new NextResponse('Not found', { status: 404 })
  try {
    const jpeg = await renderSlide(loaded.deck, page)
    return new NextResponse(new Uint8Array(jpeg), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
    })
  } catch (err) {
    console.error('[instagram] slide render failed:', err)
    return new NextResponse('Could not draw this slide', { status: 500 })
  }
}

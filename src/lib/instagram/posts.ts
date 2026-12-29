import { prisma } from '@/lib/prisma'
import { SITE_CONFIG } from '@/lib/constants/config'
import { getNewsCategory } from '@/lib/newsCategories'
import { parseDeck, autoDeck, slideCount, type Deck, type DeckArticle } from '@/lib/instagram/deck'

/**
 * Posts published news articles to Instagram as a swipeable carousel (Dec 2026).
 *
 * Publishing an article queues it; a timer in this server process (started from instrumentation.ts)
 * posts due items through Meta's Instagram API. The token lives only in the server's environment:
 *   INSTAGRAM_ACCESS_TOKEN  system-user token from the "IndiaPropertyTalk Publisher" Meta app
 *   INSTAGRAM_USER_ID       the @indiapropertytalk Instagram account id
 *   INSTAGRAM_AUTOPOST=off  stops new articles being queued (posts can still be sent by hand)
 */

// Overridable only so the posting flow can be tested against a local stand-in
const GRAPH = process.env.INSTAGRAM_GRAPH_BASE || 'https://graph.facebook.com/v25.0/'
/** Time to fix a typo in the slides after pressing Publish. */
const GRACE_MS = 10 * 60 * 1000
const MAX_ATTEMPTS = 3

export type InstagramStatus = 'draft' | 'queued' | 'posting' | 'posted' | 'failed' | 'skipped'

export interface InstagramPost {
  articleId: string
  deck: string | null
  status: InstagramStatus
  scheduledFor: Date | null
  attempts: number
  mediaId: string | null
  permalink: string | null
  error: string | null
  postedAt: Date | null
  updatedAt: Date
}

export function instagramConfigured(): boolean {
  return Boolean(process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_USER_ID)
}

export function autopostEnabled(): boolean {
  return instagramConfigured() && process.env.INSTAGRAM_AUTOPOST !== 'off'
}

/** Instagram posting hours, India time: 7 AM to 11 PM. Outside them a post waits until 8 AM. */
export function nextSlot(from: Date): Date {
  const t = new Date(from.getTime() + GRACE_MS)
  const IST = 330 * 60 * 1000
  const local = new Date(t.getTime() + IST)
  const hour = local.getUTCHours()
  if (hour >= 7 && hour < 23) return t
  const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 8, 0, 0))
  if (hour >= 23) day.setUTCDate(day.getUTCDate() + 1)
  return new Date(day.getTime() - IST)
}

export async function getInstagramPost(articleId: string): Promise<InstagramPost | null> {
  try {
    const rows = await prisma.$queryRaw<InstagramPost[]>`SELECT * FROM "public"."instagram_posts" WHERE "articleId" = ${articleId}`
    return rows[0] ?? null
  } catch {
    return null
  }
}

/** The article fields a deck is built from, or null if the article is gone. */
async function deckArticle(articleId: string): Promise<(DeckArticle & { isPublished: boolean; slug: string }) | null> {
  const a = await prisma.newsArticle.findUnique({
    where: { id: articleId },
    select: { title: true, summary: true, body: true, category: true, publishedAt: true, isPublished: true, slug: true, city: { select: { name: true } } },
  })
  if (!a) return null
  return {
    title: a.title, summary: a.summary, body: a.body, categoryLabel: getNewsCategory(a.category).label,
    cityName: a.city?.name ?? null, publishedAt: a.publishedAt, isPublished: a.isPublished, slug: a.slug,
  }
}

/** The deck for an article: the editor's text if saved, otherwise built from the article. */
export async function loadDeck(articleId: string): Promise<{ deck: Deck; isPublished: boolean; post: InstagramPost | null } | null> {
  const a = await deckArticle(articleId)
  if (!a) return null
  const post = await getInstagramPost(articleId)
  const deck = post?.deck?.trim() ? parseDeck(post.deck, a) : autoDeck(a)
  return { deck, isPublished: a.isPublished, post }
}

export async function saveDeckText(articleId: string, text: string | null): Promise<void> {
  const deck = text?.trim() ? text.slice(0, 8000) : null
  await prisma.$executeRaw`INSERT INTO "public"."instagram_posts" ("articleId", "deck", "status", "updatedAt")
    VALUES (${articleId}, ${deck}, 'draft', NOW())
    ON CONFLICT ("articleId") DO UPDATE SET "deck" = EXCLUDED."deck", "updatedAt" = NOW()`
}

/** Queues an article unless it is already posted or being posted. */
export async function queueArticle(articleId: string, when: Date): Promise<void> {
  await prisma.$executeRaw`INSERT INTO "public"."instagram_posts" ("articleId", "status", "scheduledFor", "updatedAt")
    VALUES (${articleId}, 'queued', ${when}, NOW())
    ON CONFLICT ("articleId") DO UPDATE SET "status" = 'queued', "scheduledFor" = ${when}, "attempts" = 0, "error" = NULL, "updatedAt" = NOW()
    WHERE "instagram_posts"."status" NOT IN ('posted', 'posting')`
}

/** Called when an article is published for the first time. Never throws: the article must still save. */
export async function onArticlePublished(articleId: string): Promise<void> {
  if (!autopostEnabled()) return
  try {
    const existing = await getInstagramPost(articleId)
    if (existing && existing.status !== 'draft') return
    await queueArticle(articleId, nextSlot(new Date()))
  } catch (err) {
    console.error('[instagram] queue failed:', err)
  }
}

export function slideUrl(articleId: string, n: number, version: Date | number): string {
  const v = typeof version === 'number' ? version : version.getTime()
  return `${SITE_CONFIG.url}/api/instagram/slide/${encodeURIComponent(articleId)}/${n}?v=${v}`
}

export class GraphError extends Error {}

export async function graph(method: 'GET' | 'POST', path: string, params: Record<string, string>): Promise<Record<string, unknown>> {
  const body = new URLSearchParams({ ...params, access_token: process.env.INSTAGRAM_ACCESS_TOKEN ?? '' })
  const res = method === 'GET'
    ? await fetch(`${GRAPH}${path}?${body}`, { cache: 'no-store' })
    : await fetch(`${GRAPH}${path}`, { method: 'POST', body, cache: 'no-store' })
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok || json.error) {
    const e = (json.error ?? {}) as { message?: string; code?: number; error_user_msg?: string }
    throw new GraphError(`${e.error_user_msg || e.message || `HTTP ${res.status}`}${e.code ? ` (code ${e.code})` : ''}`.slice(0, 500))
  }
  return json
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Waits until Instagram has prepared a container, then publishes it. `checks` are 5 seconds apart. */
export async function publishContainer(container: string, checks: number): Promise<{ mediaId: string; permalink: string | null; reachedPublish: boolean }> {
  const ig = process.env.INSTAGRAM_USER_ID!
  for (let i = 0; i < checks; i++) {
    const s = String((await graph('GET', container, { fields: 'status_code' })).status_code ?? '')
    if (s === 'FINISHED') break
    if (s === 'ERROR' || s === 'EXPIRED') throw new GraphError(`Instagram could not prepare the post (${s})`)
    await sleep(5000)
  }
  // From here a failure may still have posted, so it is never retried automatically
  let mediaId: string
  try {
    mediaId = String((await graph('POST', `${ig}/media_publish`, { creation_id: container })).id)
  } catch (err) {
    throw Object.assign(err instanceof Error ? err : new Error(String(err)), { reachedPublish: true })
  }
  const permalink = await graph('GET', mediaId, { fields: 'permalink' }).then((r) => (r.permalink ? String(r.permalink) : null)).catch(() => null)
  return { mediaId, permalink, reachedPublish: true }
}

/** Uploads the slides and publishes the carousel. Returns the Instagram post. */
async function publishDeck(articleId: string, deck: Deck, version: number): Promise<{ mediaId: string; permalink: string | null; reachedPublish: boolean }> {
  const ig = process.env.INSTAGRAM_USER_ID!
  const children: string[] = []
  for (let n = 1; n <= slideCount(deck); n++) {
    const r = await graph('POST', `${ig}/media`, { image_url: slideUrl(articleId, n, version), is_carousel_item: 'true' })
    children.push(String(r.id))
  }
  const carousel = String((await graph('POST', `${ig}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: deck.caption })).id)
  return publishContainer(carousel, 36)
}

/** Posts one claimed row. */
async function postNow(row: InstagramPost): Promise<void> {
  const loaded = await loadDeck(row.articleId)
  if (!loaded || !loaded.isPublished) {
    await prisma.$executeRaw`UPDATE "public"."instagram_posts" SET "status" = 'skipped', "error" = 'Article is not published', "updatedAt" = NOW() WHERE "articleId" = ${row.articleId}`
    return
  }
  try {
    const r = await publishDeck(row.articleId, loaded.deck, Date.now())
    await prisma.$executeRaw`UPDATE "public"."instagram_posts" SET "status" = 'posted', "mediaId" = ${r.mediaId}, "permalink" = ${r.permalink},
      "error" = NULL, "postedAt" = NOW(), "updatedAt" = NOW() WHERE "articleId" = ${row.articleId}`
    console.log(`[instagram] posted article ${row.articleId}: ${r.permalink ?? r.mediaId}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const ambiguous = Boolean((err as { reachedPublish?: boolean }).reachedPublish)
    const attempts = row.attempts + 1
    const retry = !ambiguous && attempts < MAX_ATTEMPTS
    const note = ambiguous ? `${message}. It may still have posted: check Instagram before retrying.` : message
    const next = new Date(Date.now() + 15 * 60 * 1000)
    await prisma.$executeRaw`UPDATE "public"."instagram_posts" SET "status" = ${retry ? 'queued' : 'failed'}, "attempts" = ${attempts},
      "scheduledFor" = ${retry ? next : row.scheduledFor}, "error" = ${note.slice(0, 600)}, "updatedAt" = NOW() WHERE "articleId" = ${row.articleId}`
    console.error(`[instagram] article ${row.articleId} failed (attempt ${attempts}):`, note)
  }
}

/** Claims and posts every due article, one at a time. */
export async function runDueInstagramPosts(): Promise<void> {
  if (!instagramConfigured()) return
  // A post interrupted by a restart is not retried blindly: it may have gone out
  await prisma.$executeRaw`UPDATE "public"."instagram_posts" SET "status" = 'failed',
    "error" = 'Interrupted while posting. Check Instagram before retrying.', "updatedAt" = NOW()
    WHERE "status" = 'posting' AND "updatedAt" < NOW() - INTERVAL '20 minutes'`
  for (let i = 0; i < 5; i++) {
    const claimed = await prisma.$queryRaw<InstagramPost[]>`UPDATE "public"."instagram_posts" SET "status" = 'posting', "updatedAt" = NOW()
      WHERE "articleId" = (SELECT "articleId" FROM "public"."instagram_posts" WHERE "status" = 'queued' AND "scheduledFor" <= NOW()
        ORDER BY "scheduledFor" LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING *`
    if (!claimed[0]) return
    await postNow(claimed[0])
  }
}

let started = false

/** Checks the queue every minute. Started once per server process from instrumentation.ts. */
export function startInstagramWorker(): void {
  if (started || !instagramConfigured()) return
  started = true
  let busy = false
  const tick = async () => {
    if (busy) return
    busy = true
    try {
      await runDueInstagramPosts()
      const reels = await import('@/lib/instagram/reels')
      await reels.runDueReels()
      await reels.refreshStats()
      await reels.recordFollowers()
    } catch (err) {
      console.error('[instagram] worker tick failed:', err)
    } finally {
      busy = false
    }
  }
  setInterval(tick, 60 * 1000).unref()
  setTimeout(tick, 15 * 1000).unref()
  console.log('[instagram] worker started')
}

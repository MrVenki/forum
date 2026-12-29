import { prisma } from '@/lib/prisma'
import { SITE_CONFIG } from '@/lib/constants/config'
import { tidyCaption } from '@/lib/instagram/deck'
import { GraphError, graph, instagramConfigured, publishContainer } from '@/lib/instagram/posts'

/**
 * Posts finished videos to Instagram as Reels (Dec 2026).
 *
 * A row in instagram_reels with status 'queued' is posted once its scheduledFor time has passed. The
 * video file is an MP4 in this repository; Instagram fetches it through /api/instagram/reel/<id>.
 * Reels with a computer-made voice carry Instagram's AI label (aiGenerated, on by default).
 */

const MAX_ATTEMPTS = 3
/** Only files from this repository are ever fetched and passed on. */
const VIDEO_SOURCE = /^https:\/\/raw\.githubusercontent\.com\/MrVenki\/forum\/[\w./-]+\.mp4$/

export interface InstagramReel {
  id: string
  title: string
  caption: string
  videoUrl: string
  coverMs: number
  aiGenerated: boolean
  status: string
  scheduledFor: Date | null
  attempts: number
}

export function allowedVideoUrl(url: string): boolean {
  return VIDEO_SOURCE.test(url) && !url.includes('..')
}

/** The video of a Reel that is being posted or already posted; drafts and queued ones stay private. */
export async function reelVideoUrl(id: string): Promise<string | null> {
  try {
    const rows = await prisma.$queryRaw<{ videoUrl: string }[]>`SELECT "videoUrl" FROM "public"."instagram_reels"
      WHERE "id" = ${id} AND "status" IN ('posting', 'posted')`
    const url = rows[0]?.videoUrl
    return url && allowedVideoUrl(url) ? url : null
  } catch {
    return null
  }
}

async function postReel(reel: InstagramReel): Promise<void> {
  try {
    if (!allowedVideoUrl(reel.videoUrl)) throw new GraphError('The video address is not allowed')
    const container = await graph('POST', `${process.env.INSTAGRAM_USER_ID}/media`, {
      media_type: 'REELS',
      video_url: `${SITE_CONFIG.url}/api/instagram/reel/${encodeURIComponent(reel.id)}`,
      caption: tidyCaption(reel.caption),
      share_to_feed: 'true',
      thumb_offset: String(reel.coverMs),
      ...(reel.aiGenerated ? { is_ai_generated: 'true' } : {}),
    })
    const r = await publishContainer(String(container.id), 120)
    await prisma.$executeRaw`UPDATE "public"."instagram_reels" SET "status" = 'posted', "mediaId" = ${r.mediaId}, "permalink" = ${r.permalink},
      "error" = NULL, "postedAt" = NOW(), "updatedAt" = NOW() WHERE "id" = ${reel.id}`
    console.log(`[instagram] posted reel ${reel.id}: ${r.permalink ?? r.mediaId}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const ambiguous = Boolean((err as { reachedPublish?: boolean }).reachedPublish)
    const attempts = reel.attempts + 1
    const retry = !ambiguous && attempts < MAX_ATTEMPTS
    const note = ambiguous ? `${message}. It may still have posted: check Instagram before retrying.` : message
    const next = new Date(Date.now() + 15 * 60 * 1000)
    await prisma.$executeRaw`UPDATE "public"."instagram_reels" SET "status" = ${retry ? 'queued' : 'failed'}, "attempts" = ${attempts},
      "scheduledFor" = ${retry ? next : reel.scheduledFor}, "error" = ${note.slice(0, 600)}, "updatedAt" = NOW() WHERE "id" = ${reel.id}`
    console.error(`[instagram] reel ${reel.id} failed (attempt ${attempts}):`, note)
  }
}

/** Claims and posts at most one due Reel per call. */
export async function runDueReels(): Promise<void> {
  if (!instagramConfigured()) return
  // A post interrupted by a restart is not retried blindly: it may have gone out
  await prisma.$executeRaw`UPDATE "public"."instagram_reels" SET "status" = 'failed',
    "error" = 'Interrupted while posting. Check Instagram before retrying.', "updatedAt" = NOW()
    WHERE "status" = 'posting' AND "updatedAt" < NOW() - INTERVAL '20 minutes'`
  const claimed = await prisma.$queryRaw<InstagramReel[]>`UPDATE "public"."instagram_reels" SET "status" = 'posting', "updatedAt" = NOW()
    WHERE "id" = (SELECT "id" FROM "public"."instagram_reels" WHERE "status" = 'queued' AND "scheduledFor" <= NOW()
      ORDER BY "scheduledFor" LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING *`
  if (claimed[0]) await postReel(claimed[0])
}

const METRICS = ['views', 'reach', 'shares', 'saved', 'likes', 'comments'] as const

/** Reads the figures of one post from the last 60 days that has not been checked for 12 hours. */
export async function refreshStats(): Promise<void> {
  if (!instagramConfigured()) return
  const due = await prisma.$queryRaw<{ mediaId: string }[]>`SELECT m."mediaId" FROM (
      SELECT "mediaId", "postedAt" FROM "public"."instagram_posts" WHERE "status" = 'posted' AND "mediaId" IS NOT NULL
      UNION ALL
      SELECT "mediaId", "postedAt" FROM "public"."instagram_reels" WHERE "status" = 'posted' AND "mediaId" IS NOT NULL
    ) m LEFT JOIN "public"."instagram_stats" s ON s."mediaId" = m."mediaId"
    WHERE m."postedAt" > NOW() - INTERVAL '60 days' AND m."postedAt" < NOW() - INTERVAL '1 hour'
      AND (s."fetchedAt" IS NULL OR s."fetchedAt" < NOW() - INTERVAL '12 hours')
    ORDER BY s."fetchedAt" ASC NULLS FIRST LIMIT 1`
  const id = due[0]?.mediaId
  if (!id) return
  const v: Partial<Record<(typeof METRICS)[number], number>> = {}
  let error: string | null = null
  try {
    const json = await graph('GET', `${id}/insights`, { metric: METRICS.join(',') })
    for (const row of (json.data ?? []) as { name?: string; values?: { value?: unknown }[] }[]) {
      const name = METRICS.find((m) => m === row.name)
      const value = row.values?.[0]?.value
      if (name && typeof value === 'number') v[name] = value
    }
  } catch (err) {
    error = (err instanceof Error ? err.message : String(err)).slice(0, 500)
  }
  // A failed read keeps the last good figures
  await prisma.$executeRaw`INSERT INTO "public"."instagram_stats" ("mediaId", "views", "reach", "shares", "saved", "likes", "comments", "error", "fetchedAt")
    VALUES (${id}, ${v.views ?? null}, ${v.reach ?? null}, ${v.shares ?? null}, ${v.saved ?? null}, ${v.likes ?? null}, ${v.comments ?? null}, ${error}, NOW())
    ON CONFLICT ("mediaId") DO UPDATE SET
      "views" = COALESCE(EXCLUDED."views", "instagram_stats"."views"), "reach" = COALESCE(EXCLUDED."reach", "instagram_stats"."reach"),
      "shares" = COALESCE(EXCLUDED."shares", "instagram_stats"."shares"), "saved" = COALESCE(EXCLUDED."saved", "instagram_stats"."saved"),
      "likes" = COALESCE(EXCLUDED."likes", "instagram_stats"."likes"), "comments" = COALESCE(EXCLUDED."comments", "instagram_stats"."comments"),
      "error" = EXCLUDED."error", "fetchedAt" = NOW()`
}

/** Notes the account's follower count once a day (Indian time), so growth can be compared over time. */
export async function recordFollowers(): Promise<void> {
  if (!instagramConfigured()) return
  // A failed read is tried again after 6 hours
  const fresh = await prisma.$queryRaw<{ day: Date }[]>`SELECT "day" FROM "public"."instagram_followers"
    WHERE "day" = (NOW() AT TIME ZONE 'Asia/Kolkata')::date AND ("followers" IS NOT NULL OR "fetchedAt" > NOW() - INTERVAL '6 hours')`
  if (fresh.length) return
  let followers: number | null = null
  let error: string | null = null
  try {
    const json = await graph('GET', `${process.env.INSTAGRAM_USER_ID}`, { fields: 'followers_count' })
    if (typeof json.followers_count === 'number') followers = json.followers_count
    else error = 'No follower count in the reply'
  } catch (err) {
    error = (err instanceof Error ? err.message : String(err)).slice(0, 500)
  }
  await prisma.$executeRaw`INSERT INTO "public"."instagram_followers" ("day", "followers", "error", "fetchedAt")
    VALUES ((NOW() AT TIME ZONE 'Asia/Kolkata')::date, ${followers}, ${error}, NOW())
    ON CONFLICT ("day") DO UPDATE SET "followers" = EXCLUDED."followers", "error" = EXCLUDED."error", "fetchedAt" = NOW()`
}

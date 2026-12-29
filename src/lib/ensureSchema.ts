import { prisma } from '@/lib/prisma'

/**
 * Creates tables that were added after the live database was set up.
 * The Oracle deploy does not run Prisma migrations, so the app applies these itself
 * on start-up, using its own database connection. Every statement is idempotent
 * (same SQL as prisma/migrations/20261121000000_add_rating_replies).
 */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "public"."rating_replies" (
    "id" TEXT NOT NULL,
    "ratingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "rating_replies_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "rating_replies_ratingId_createdAt_idx" ON "public"."rating_replies"("ratingId", "createdAt")`,
  `DO $$ BEGIN
    ALTER TABLE "public"."rating_replies" ADD CONSTRAINT "rating_replies_ratingId_fkey"
      FOREIGN KEY ("ratingId") REFERENCES "public"."ratings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "public"."rating_replies" ADD CONSTRAINT "rating_replies_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `ALTER TABLE "public"."rating_replies" ENABLE ROW LEVEL SECURITY`,
]

export async function ensureSchema(): Promise<void> {
  const exists = await reviewRepliesTableExists()
  if (exists) return
  for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql)
  console.log('[ensureSchema] created table rating_replies')
}

const fk = (table: string, name: string, col: string, ref: string, onDelete: string) => `DO $$ BEGIN
    ALTER TABLE "public"."${table}" ADD CONSTRAINT "${name}"
      FOREIGN KEY ("${col}") REFERENCES "public"."${ref}"("id") ON DELETE ${onDelete} ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`

/**
 * Community posts (Nov 2026): same SQL as prisma/migrations/20261122000000_add_community,
 * written so that every statement can run again safely.
 */
const COMMUNITY_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "public"."community_posts" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "cityId" TEXT,
    "userId" TEXT NOT NULL,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "helpfulCount" INTEGER NOT NULL DEFAULT 0,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "community_posts_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "public"."community_replies" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "parentId" TEXT,
    "content" TEXT NOT NULL,
    "helpfulCount" INTEGER NOT NULL DEFAULT 0,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "community_replies_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "public"."community_votes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "community_votes_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "public"."community_reports" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "community_reports_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "community_posts_slug_key" ON "public"."community_posts"("slug")`,
  `CREATE INDEX IF NOT EXISTS "community_posts_createdAt_idx" ON "public"."community_posts"("createdAt" DESC)`,
  `CREATE INDEX IF NOT EXISTS "community_posts_cityId_createdAt_idx" ON "public"."community_posts"("cityId", "createdAt" DESC)`,
  `CREATE INDEX IF NOT EXISTS "community_replies_postId_createdAt_idx" ON "public"."community_replies"("postId", "createdAt")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "community_votes_userId_targetType_targetId_key" ON "public"."community_votes"("userId", "targetType", "targetId")`,
  `CREATE INDEX IF NOT EXISTS "community_reports_isResolved_createdAt_idx" ON "public"."community_reports"("isResolved", "createdAt" DESC)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "community_reports_userId_targetType_targetId_key" ON "public"."community_reports"("userId", "targetType", "targetId")`,
  fk('community_posts', 'community_posts_cityId_fkey', 'cityId', 'cities', 'SET NULL'),
  fk('community_posts', 'community_posts_userId_fkey', 'userId', 'users', 'RESTRICT'),
  fk('community_replies', 'community_replies_postId_fkey', 'postId', 'community_posts', 'CASCADE'),
  fk('community_replies', 'community_replies_userId_fkey', 'userId', 'users', 'RESTRICT'),
  `ALTER TABLE "public"."community_posts" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "public"."community_replies" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "public"."community_votes" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "public"."community_reports" ENABLE ROW LEVEL SECURITY`,
  // Follows (added later the same day): prisma/migrations/20261122020000_add_community_follows
  `CREATE TABLE IF NOT EXISTS "public"."community_follows" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "community_follows_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "community_follows_postId_userId_key" ON "public"."community_follows"("postId", "userId")`,
  fk('community_follows', 'community_follows_postId_fkey', 'postId', 'community_posts', 'CASCADE'),
  fk('community_follows', 'community_follows_userId_fkey', 'userId', 'users', 'CASCADE'),
  `ALTER TABLE "public"."community_follows" ENABLE ROW LEVEL SECURITY`,
]

/** Creates the community tables if any is missing. Safe to run on every start. */
export async function ensureCommunitySchema(): Promise<void> {
  if (await communityTablesExist()) return
  for (const sql of COMMUNITY_STATEMENTS) await prisma.$executeRawUnsafe(sql)
  console.log('[ensureSchema] created community tables')
}

export async function communityTablesExist(): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`SELECT (
    to_regclass('public.community_posts') IS NOT NULL AND to_regclass('public.community_replies') IS NOT NULL AND
    to_regclass('public.community_votes') IS NOT NULL AND to_regclass('public.community_reports') IS NOT NULL AND
    to_regclass('public.community_follows') IS NOT NULL
  ) AS "exists"`
  return rows[0]?.exists === true
}

/**
 * Admin edits (Nov 2026): the edit log and old-address redirects for listings moved to another city.
 * Same SQL as prisma/migrations/20261122040000_add_admin_edits; every statement can run again safely.
 */
const ADMIN_EDIT_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "public"."admin_edit_logs" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "adminName" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "targetLabel" TEXT NOT NULL,
    "targetUrl" TEXT,
    "field" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_edit_logs_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "public"."topic_redirects" (
    "id" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "topic_redirects_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "admin_edit_logs_targetType_targetId_idx" ON "public"."admin_edit_logs"("targetType", "targetId")`,
  `CREATE INDEX IF NOT EXISTS "admin_edit_logs_createdAt_idx" ON "public"."admin_edit_logs"("createdAt" DESC)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "topic_redirects_cityId_slug_key" ON "public"."topic_redirects"("cityId", "slug")`,
  `ALTER TABLE "public"."admin_edit_logs" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "public"."topic_redirects" ENABLE ROW LEVEL SECURITY`,
]

/** Creates the admin edit tables if either is missing. Safe to run on every start. */
export async function ensureAdminEditSchema(): Promise<void> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`SELECT (
    to_regclass('public.admin_edit_logs') IS NOT NULL AND to_regclass('public.topic_redirects') IS NOT NULL
  ) AS "exists"`
  if (rows[0]?.exists === true) return
  for (const sql of ADMIN_EDIT_STATEMENTS) await prisma.$executeRawUnsafe(sql)
  console.log('[ensureSchema] created admin edit tables')
}

/**
 * Real estate news (Dec 2026): articles written by admins. Every statement can run again safely.
 */
const NEWS_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "public"."news_articles" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "cityId" TEXT,
    "imageUrl" TEXT,
    "imageAlt" TEXT,
    "sources" TEXT,
    "authorId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "news_articles_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "news_articles_slug_key" ON "public"."news_articles"("slug")`,
  `CREATE INDEX IF NOT EXISTS "news_articles_isPublished_publishedAt_idx" ON "public"."news_articles"("isPublished", "publishedAt" DESC)`,
  fk('news_articles', 'news_articles_cityId_fkey', 'cityId', 'cities', 'SET NULL'),
  fk('news_articles', 'news_articles_authorId_fkey', 'authorId', 'users', 'RESTRICT'),
  `ALTER TABLE "public"."news_articles" ENABLE ROW LEVEL SECURITY`,
  // Comments, comment likes and reactions (added 2026-12-11)
  `CREATE TABLE IF NOT EXISTS "public"."news_comments" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "parentId" TEXT,
    "content" TEXT NOT NULL,
    "helpfulCount" INTEGER NOT NULL DEFAULT 0,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "news_comments_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "public"."news_comment_likes" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "news_comment_likes_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "public"."news_reactions" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reaction" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "news_reactions_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "news_comments_articleId_createdAt_idx" ON "public"."news_comments"("articleId", "createdAt")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "news_comment_likes_commentId_userId_key" ON "public"."news_comment_likes"("commentId", "userId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "news_reactions_articleId_userId_key" ON "public"."news_reactions"("articleId", "userId")`,
  `CREATE INDEX IF NOT EXISTS "news_reactions_articleId_idx" ON "public"."news_reactions"("articleId")`,
  fk('news_comments', 'news_comments_articleId_fkey', 'articleId', 'news_articles', 'CASCADE'),
  fk('news_comments', 'news_comments_userId_fkey', 'userId', 'users', 'RESTRICT'),
  fk('news_comment_likes', 'news_comment_likes_commentId_fkey', 'commentId', 'news_comments', 'CASCADE'),
  fk('news_comment_likes', 'news_comment_likes_userId_fkey', 'userId', 'users', 'CASCADE'),
  fk('news_reactions', 'news_reactions_articleId_fkey', 'articleId', 'news_articles', 'CASCADE'),
  fk('news_reactions', 'news_reactions_userId_fkey', 'userId', 'users', 'CASCADE'),
  `ALTER TABLE "public"."news_comments" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "public"."news_comment_likes" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "public"."news_reactions" ENABLE ROW LEVEL SECURITY`,
]

/** Creates the news table if it is missing. Safe to run on every start. */
export async function ensureNewsSchema(): Promise<void> {
  if (await newsTableExists()) return
  for (const sql of NEWS_STATEMENTS) await prisma.$executeRawUnsafe(sql)
  console.log('[ensureSchema] created news tables')
}

export async function newsTableExists(): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`SELECT (
    to_regclass('public.news_articles') IS NOT NULL AND to_regclass('public.news_comments') IS NOT NULL AND
    to_regclass('public.news_comment_likes') IS NOT NULL AND to_regclass('public.news_reactions') IS NOT NULL
  ) AS "exists"`
  return rows[0]?.exists === true
}

/** Adds the TIER2 (Nov 2026) and OTHER (Dec 2026, towns) city tiers. Idempotent; ADD VALUE must run outside a transaction. */
export async function ensureCityTiers(): Promise<void> {
  await prisma.$executeRawUnsafe(`ALTER TYPE "public"."CityTier" ADD VALUE IF NOT EXISTS 'TIER2'`)
  await prisma.$executeRawUnsafe(`ALTER TYPE "public"."CityTier" ADD VALUE IF NOT EXISTS 'OTHER'`)
}

export async function reviewRepliesTableExists(): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`SELECT to_regclass('public.rating_replies') IS NOT NULL AS "exists"`
  return rows[0]?.exists === true
}

/**
 * Instagram posts (Dec 2026): one row per news article that goes to Instagram. The row holds the
 * editor's slide text (NULL = built from the article), the queue state and the published post.
 */
const INSTAGRAM_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "public"."instagram_posts" (
    "articleId" TEXT NOT NULL,
    "deck" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "scheduledFor" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "mediaId" TEXT,
    "permalink" TEXT,
    "error" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instagram_posts_pkey" PRIMARY KEY ("articleId")
  )`,
  `CREATE INDEX IF NOT EXISTS "instagram_posts_status_scheduledFor_idx" ON "public"."instagram_posts"("status", "scheduledFor")`,
  fk('instagram_posts', 'instagram_posts_articleId_fkey', 'articleId', 'news_articles', 'CASCADE'),
  `ALTER TABLE "public"."instagram_posts" ENABLE ROW LEVEL SECURITY`,
]

/** Creates the Instagram posts table if it is missing. Safe to run on every start (after the news tables). */
export async function ensureInstagramSchema(): Promise<void> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`SELECT to_regclass('public.instagram_posts') IS NOT NULL AS "exists"`
  if (rows[0]?.exists === true) return
  for (const sql of INSTAGRAM_STATEMENTS) await prisma.$executeRawUnsafe(sql)
  console.log('[ensureSchema] created instagram_posts')
}

/**
 * Reels (Dec 2026): finished videos queued for Instagram, and the view figures of everything posted.
 * Stats are keyed by Instagram media id, so they cover both the news carousels and the Reels.
 */
const REEL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "public"."instagram_reels" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "videoUrl" TEXT NOT NULL,
    "coverMs" INTEGER NOT NULL DEFAULT 0,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT TRUE,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "scheduledFor" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "mediaId" TEXT,
    "permalink" TEXT,
    "error" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instagram_reels_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "instagram_reels_status_scheduledFor_idx" ON "public"."instagram_reels"("status", "scheduledFor")`,
  `ALTER TABLE "public"."instagram_reels" ENABLE ROW LEVEL SECURITY`,
  `CREATE TABLE IF NOT EXISTS "public"."instagram_stats" (
    "mediaId" TEXT NOT NULL,
    "views" INTEGER,
    "reach" INTEGER,
    "shares" INTEGER,
    "saved" INTEGER,
    "likes" INTEGER,
    "comments" INTEGER,
    "error" TEXT,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instagram_stats_pkey" PRIMARY KEY ("mediaId")
  )`,
  `ALTER TABLE "public"."instagram_stats" ENABLE ROW LEVEL SECURITY`,
  `CREATE TABLE IF NOT EXISTS "public"."instagram_followers" (
    "day" DATE NOT NULL,
    "followers" INTEGER,
    "error" TEXT,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instagram_followers_pkey" PRIMARY KEY ("day")
  )`,
  `ALTER TABLE "public"."instagram_followers" ENABLE ROW LEVEL SECURITY`,
]

/** Creates the Reels and stats tables if they are missing. Safe to run on every start. */
export async function ensureReelSchema(): Promise<void> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`SELECT to_regclass('public.instagram_reels') IS NOT NULL AND to_regclass('public.instagram_stats') IS NOT NULL
    AND to_regclass('public.instagram_followers') IS NOT NULL AS "exists"`
  if (rows[0]?.exists === true) return
  for (const sql of REEL_STATEMENTS) await prisma.$executeRawUnsafe(sql)
  console.log('[ensureSchema] created the Instagram Reel, stats and follower tables')
}

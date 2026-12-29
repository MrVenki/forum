/** Runs once when the Next.js server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  try {
    const { ensureSchema } = await import('@/lib/ensureSchema')
    await ensureSchema()
  } catch (err) {
    // Never block start-up; review replies just stay unavailable until this succeeds
    console.error('[ensureSchema] failed:', err)
  }
  try {
    const { ensureCommunitySchema } = await import('@/lib/ensureSchema')
    await ensureCommunitySchema()
  } catch (err) {
    // Never block start-up; community pages show an empty list until this succeeds
    console.error('[ensureSchema] community tables failed:', err)
  }
  try {
    const { ensureAdminEditSchema } = await import('@/lib/ensureSchema')
    await ensureAdminEditSchema()
  } catch (err) {
    // Never block start-up; admin edits still save, only the edit log and city-move redirects wait
    console.error('[ensureSchema] admin edit tables failed:', err)
  }
  try {
    const { ensureNewsSchema } = await import('@/lib/ensureSchema')
    await ensureNewsSchema()
  } catch (err) {
    // Never block start-up; the news pages show an empty list until this succeeds
    console.error('[ensureSchema] news table failed:', err)
  }
  try {
    const { ensureReelSchema } = await import('@/lib/ensureSchema')
    await ensureReelSchema()
  } catch (err) {
    // Never block start-up; news carousels still post, only Reels and view figures wait
    console.error('[ensureSchema] reel tables failed:', err)
  }
  try {
    const { ensureInstagramSchema } = await import('@/lib/ensureSchema')
    await ensureInstagramSchema()
    const { startInstagramWorker } = await import('@/lib/instagram/posts')
    startInstagramWorker()
  } catch (err) {
    // Never block start-up; articles still publish, they just are not posted to Instagram
    console.error('[instagram] setup failed:', err)
  }
  try {
    const { ensureCityTiers } = await import('@/lib/ensureSchema')
    await ensureCityTiers()
    const { seedTier2Cities } = await import('@/lib/tier2Seed')
    await seedTier2Cities()
  } catch (err) {
    // Never block start-up; the new city pages just show "not found" until this succeeds
    console.error('[tier2Seed] failed:', err)
  }
}

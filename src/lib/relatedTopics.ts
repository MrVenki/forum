import { prisma } from '@/lib/prisma'
import { getDuplicateMap } from '@/lib/duplicateTopics'

export interface NearbyRow {
  id: string
  slug: string
  propertyType: string
  priceMin: number | null
}

/**
 * The listings either side of `id` when a city's listings are ordered by type, then price. The list wraps
 * round, so every listing is linked from as many pages as it links to and none is left out.
 */
export function neighbours<T extends NearbyRow>(rows: T[], id: string, take: number): T[] {
  const sorted = [...rows].sort(
    (a, b) =>
      a.propertyType.localeCompare(b.propertyType) ||
      (a.priceMin ?? Infinity) - (b.priceMin ?? Infinity) ||
      a.slug.localeCompare(b.slug)
  )
  const at = sorted.findIndex((r) => r.id === id)
  if (at === -1) return sorted.slice(0, take)
  const out: T[] = []
  for (let step = 1; out.length < take && out.length < sorted.length - 1; step++) {
    for (const i of [at + step, at - step]) {
      const row = sorted[((i % sorted.length) + sorted.length) % sorted.length]
      if (out.length < take && row.id !== id && !out.includes(row)) out.push(row)
    }
  }
  return out
}

/** Similar listings in the same city, for the "More in <city>" box on a listing page. */
export async function getRelatedTopics(topicId: string, city: { id: string; slug: string }, take = 4) {
  const [rows, duplicates] = await Promise.all([
    prisma.topic.findMany({
      where: { cityId: city.id, isPublished: true },
      select: { id: true, slug: true, propertyName: true, propertyType: true, priceMin: true, avgRating: true },
    }),
    getDuplicateMap().catch(() => ({} as Record<string, string>)),
  ])
  // Second listings of a project are left out; the page itself stays in so its place in the order is known
  const list = rows
    .filter((r) => r.id === topicId || !duplicates[`/${city.slug}/${r.slug}`])
    .map((r) => ({ ...r, priceMin: r.priceMin == null ? null : Number(r.priceMin) }))
  return neighbours(list, topicId, take)
}

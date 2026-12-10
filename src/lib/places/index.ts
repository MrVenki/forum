// Server only: loads a 350 KB list. The browser asks /api/places instead.
import { prisma } from '@/lib/prisma'
import { slugify } from '@/lib/utils/slugify'
import rawPlaces from './india-places.json'

/**
 * Every Indian city, town and village with 500+ people, for the city picker on the posting form.
 * Data: GeoNames (geonames.org, CC BY 4.0). Rebuild with scripts/build-india-places.py.
 *
 * A place gets its own city page only when someone posts there (it is created then, as tier OTHER),
 * and that page stays out of Google until it has a few listings (see TOWN_INDEX_MIN_TOPICS).
 * Suburbs of our main cities (Kukatpally, Rohini…) are filed under the main city instead.
 */

type PlaceRow = [id: number, name: string, state: string, population: number, hubSlug: string | null]
const PLACES = rawPlaces as PlaceRow[]

/** A town page is noindexed, and left out of the sitemap, until it has this many listings. */
export const TOWN_INDEX_MIN_TOPICS = 3

export interface PlaceOption {
  /** What the form submits as cityId: a city's id, or "gn:<GeoNames id>" for a town without a page yet */
  value: string
  name: string
  state: string
  /** Slug of the existing city page this choice posts to (null for a new town) */
  slug: string | null
  /** Set for a suburb: the main city it is filed under */
  underCity?: string
  /** The locality to suggest for the address field when the place is a suburb */
  locality?: string
  topicCount?: number
}

// Old and other common names people type. Keys and values are normalised.
const ALIASES: Record<string, string> = {
  bangalore: 'bengaluru', bombay: 'mumbai', madras: 'chennai', calcutta: 'kolkata',
  gurgaon: 'gurugram', vizag: 'visakhapatnam', baroda: 'vadodara', poona: 'pune',
  trivandrum: 'thiruvananthapuram', cochin: 'kochi', mysore: 'mysuru', mangalore: 'mangaluru',
  pondicherry: 'puducherry', rajamahendravaram: 'rajahmundry', rajamundry: 'rajahmundry',
  'sas nagar': 'mohali', 'sahibzada ajit singh nagar': 'mohali', benares: 'varanasi', banaras: 'varanasi',
  allahabad: 'prayagraj', hubli: 'hubballi', belgaum: 'belagavi', gulbarga: 'kalaburagi',
  trichy: 'tiruchirappalli', tirupathi: 'tirupati', simla: 'shimla',
}

export function normalise(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const INDEX = PLACES.map((p) => ({ row: p, key: normalise(p[1]) }))

/** Damerau–Levenshtein (optimal string alignment) distance, for typos like "maholi" → "mohali". */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

/** 0 = exact, 1 = starts with, 2 = a later word starts with, 3 = contains, 4.x = typo x letters off; null = no match */
function matchRank(key: string, q: string): number | null {
  if (key === q) return 0
  if (key.startsWith(q)) return 1
  if (key.includes(' ' + q)) return 2
  if (q.length >= 3 && key.includes(q)) return 3
  if (q.length >= 4) {
    const allowed = q.length >= 6 ? 2 : 1
    const d = Math.min(editDistance(key.slice(0, q.length), q), editDistance(key, q))
    if (d <= allowed) return 4 + d / 10 // closer spellings first
  }
  return null
}

interface DbCity { id: string; name: string; slug: string; state: string; tier: string; _count: { topics: number } }

let cityCache: { at: number; cities: DbCity[] } | null = null
async function dbCities(): Promise<DbCity[]> {
  if (cityCache && Date.now() - cityCache.at < 60_000) return cityCache.cities
  const cities = await prisma.city.findMany({
    where: { isActive: true },
    select: { id: true, name: true, slug: true, state: true, tier: true, _count: { select: { topics: { where: { isPublished: true } } } } },
    orderBy: [{ tier: 'asc' }, { name: 'asc' }],
  })
  cityCache = { at: Date.now(), cities }
  return cities
}

function cityOption(c: DbCity): PlaceOption {
  return { value: c.id, name: c.name, state: c.state, slug: c.slug, topicCount: c._count.topics }
}

/** The city page an existing database city has for this place, if any. */
function existingCityFor(row: PlaceRow, cities: DbCity[]): DbCity | undefined {
  if (row[4]) return cities.find((c) => c.slug === row[4])
  const s = slugify(normalise(row[1]))
  return cities.find((c) => c.state === row[2] && (c.slug === s || c.slug === `${s}-${slugify(row[2])}` || normalise(c.name) === normalise(row[1])))
}

/** Search for the picker. An empty query lists the cities that already have pages. */
export async function searchPlaces(query: string, limit = 12): Promise<PlaceOption[]> {
  const cities = await dbCities()
  let q = normalise(query)
  if (!q) return cities.filter((c) => c.tier !== 'OTHER' || c._count.topics > 0).map(cityOption)
  const alias = ALIASES[q]
  const rankFor = (key: string): number | null => {
    const a = matchRank(key, q)
    const b = alias ? matchRank(key, alias) : null
    if (a === null) return b
    return b === null ? a : Math.min(a, b)
  }

  type Hit = { rank: number; pop: number; option: PlaceOption; cityId?: string }
  const hits: Hit[] = []
  for (const c of cities) {
    const rank = rankFor(normalise(c.name))
    // Existing city pages come first among equally good matches
    if (rank !== null) hits.push({ rank, pop: Number.MAX_SAFE_INTEGER, option: cityOption(c), cityId: c.id })
  }
  for (const { row, key } of INDEX) {
    const rank = rankFor(key)
    if (rank === null) continue
    const existing = existingCityFor(row, cities)
    if (row[4] && existing) {
      // A suburb: post under the main city, and suggest the locality for the address
      hits.push({
        rank, pop: row[3],
        option: { ...cityOption(existing), name: row[1], state: row[2], underCity: existing.name, locality: row[1] },
      })
    } else if (existing) {
      hits.push({ rank, pop: row[3], option: cityOption(existing), cityId: existing.id })
    } else if (!row[4]) {
      hits.push({ rank, pop: row[3], option: { value: `gn:${row[0]}`, name: row[1], state: row[2], slug: null } })
    }
  }
  hits.sort((a, b) => a.rank - b.rank || b.pop - a.pop || a.option.name.localeCompare(b.option.name))
  // Spelling guesses only help when the name itself found little
  const direct = hits.filter((h) => h.rank < 4).length
  if (direct >= 5) hits.splice(direct)

  const seen = new Set<string>()
  const out: PlaceOption[] = []
  for (const h of hits) {
    const k = h.option.underCity ? `${h.option.value}|${h.option.name}` : h.option.value
    if (seen.has(k)) continue
    seen.add(k)
    out.push(h.option)
    if (out.length >= limit) break
  }
  return out
}

// Top-level paths a city slug must never take
const RESERVED = new Set([
  'about', 'admin', 'api', 'cities', 'community', 'contact', 'developer', 'developers', 'disclaimer',
  'login', 'news', 'new-topic', 'privacy-policy', 'profile', 'register', 'review', 'search', 'terms-of-use',
  'tools', 'verify-email', 'sitemap', 'robots', 'icons', 'og-default', 'logo-icon',
])

export class UnknownPlaceError extends Error {}

/**
 * Turns what the picker submitted into a city row: an existing city id is returned as is;
 * "gn:<id>" finds the city page for that town, creating it the first time someone posts there.
 */
export async function resolveCityChoice(value: string): Promise<{ id: string; slug: string; name: string } | null> {
  if (!value.startsWith('gn:')) {
    return prisma.city.findFirst({ where: { id: value, isActive: true }, select: { id: true, slug: true, name: true } })
  }
  const gid = Number(value.slice(3))
  const row = PLACES.find((p) => p[0] === gid)
  if (!row) throw new UnknownPlaceError('That place is not in our list. Please pick it again.')

  cityCache = null
  const cities = await dbCities()
  const existing = existingCityFor(row, cities)
  if (existing) return { id: existing.id, slug: existing.slug, name: existing.name }
  if (row[4]) throw new UnknownPlaceError('Please pick the city again.')

  const base = slugify(normalise(row[1])) || `town-${gid}`
  const taken = await prisma.city.findUnique({ where: { slug: base }, select: { id: true } })
  const slug = RESERVED.has(base) || taken ? `${base}-${slugify(row[2])}` : base
  try {
    const created = await prisma.city.create({
      data: { name: row[1], slug, state: row[2], tier: 'OTHER', isActive: true },
      select: { id: true, slug: true, name: true },
    })
    cityCache = null
    return created
  } catch {
    // Someone else created it a moment ago
    const again = await prisma.city.findUnique({ where: { slug }, select: { id: true, slug: true, name: true } })
    if (again) return again
    throw new Error('Could not add this town')
  }
}

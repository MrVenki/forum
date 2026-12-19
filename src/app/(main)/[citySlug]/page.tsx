import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { SITE_CONFIG, PROPERTY_TYPES, PAGINATION } from '@/lib/constants/config'
import { INDIAN_CITIES } from '@/lib/constants/cities'
import { TopicCard } from '@/components/topic/TopicCard'
import { Breadcrumbs } from '@/components/layout/Breadcrumbs'
import { Pagination } from '@/components/shared/Pagination'
import { EmptyState } from '@/components/shared/EmptyState'
import { CityPropertySearch } from '@/components/city/CityPropertySearch'
import { Badge } from '@/components/ui/badge'
import { MapPin, TrendingUp, MessageSquare, Clock, HelpCircle, Star, ArrowRight } from 'lucide-react'
import { getLatestPosts } from '@/lib/community'
import { PostRow } from '@/components/community/PostBits'
import type { TopicWithRelations } from '@/types'
import { getCityAreas } from '@/lib/areaPrices'
import { TOWN_INDEX_MIN_TOPICS } from '@/lib/places'
import { safeJsonLd } from '@/lib/utils/jsonLd'

export const revalidate = 3600

export async function generateStaticParams() {
  // Tier 2 cities are added to the database when the new server starts, after the build,
  // so they render on first request instead of being pre-built as "not found".
  return INDIAN_CITIES.filter((city) => city.tier !== 'TIER2').map((city) => ({ citySlug: city.slug }))
}

interface Props {
  params: Promise<{ citySlug: string }>
  searchParams: Promise<{ page?: string; sort?: string; type?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const city = await prisma.city.findUnique({
    where: { slug: params.citySlug, isActive: true },
    include: { _count: { select: { topics: { where: { isPublished: true } } } } },
  })
  if (!city) return {}
  // A town page made by a member's first post stays out of Google until it has a few listings
  const thinTown = city.tier === 'OTHER' && city._count.topics < TOWN_INDEX_MIN_TOPICS

  // Page 2+ lists different topics, so each page is its own canonical (Google advises against
  // pointing every page of a series at page 1). Sort and type filters only reorder the same
  // topics, so those stay canonical to the plain list.
  const searchParams = await props.searchParams
  const page = Math.max(1, parseInt(searchParams.page || '1') || 1)
  const canonical = `${SITE_CONFIG.url}/${city.slug}${page > 1 ? `?page=${page}` : ''}`

  const title = `${city.name} Property Reviews & Discussion Forum${page > 1 ? ` – Page ${page}` : ''}`
  const description = `Join ${city.name}'s property community. Read honest reviews, ratings, and discussions about real estate projects in ${city.name}, ${city.state}. Powered by real buyers and residents.`

  return {
    title,
    description,
    alternates: { canonical },
    ...(thinTown ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
    },
  }
}

export const dynamicParams = true

export default async function CityPage(props: Props) {
  const params = await props.params
  const searchParams = await props.searchParams
  const city = await prisma.city.findUnique({
    where: { slug: params.citySlug, isActive: true },
    include: { _count: { select: { topics: { where: { isPublished: true } } } } },
  })
  if (!city) notFound()

  const page = Math.max(1, parseInt(searchParams.page || '1'))
  const sort = searchParams.sort || 'latest'
  const type = searchParams.type || ''
  const limit = PAGINATION.TOPICS_PER_PAGE

  const where = {
    cityId: city.id,
    isPublished: true,
    ...(type ? { propertyType: type as 'APARTMENT' } : {}),
  }

  const orderBy =
    sort === 'top-rated' ? { avgRating: 'desc' as const }
    : sort === 'most-discussed' ? { commentCount: 'desc' as const }
    : { createdAt: 'desc' as const }

  const [topics, total, allTopicsForSearch] = await Promise.all([
    prisma.topic.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        city: { select: { id: true, name: true, slug: true, tier: true } },
        user: { select: { id: true, name: true, username: true, image: true } },
      },
    }),
    prisma.topic.count({ where }),
    prisma.topic.findMany({
      where: { cityId: city.id, isPublished: true },
      select: {
        slug: true,
        propertyName: true,
        propertyType: true,
        avgRating: true,
        ratingCount: true,
      },
      orderBy: { propertyName: 'asc' },
    }),
  ])

  const totalPages = Math.ceil(total / limit)
  const cityPosts = page === 1 && !type ? await getLatestPosts({ take: 5, cityId: city.id }) : []
  const priceAreas = (await getCityAreas(city.slug))?.areas.length ?? 0

  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${city.name} Property Forum Topics`,
    url: `${SITE_CONFIG.url}/${city.slug}`,
    numberOfItems: total,
    itemListElement: topics.slice(0, 10).map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${SITE_CONFIG.url}/${city.slug}/${t.slug}`,
      name: t.propertyName,
    })),
  }


  const SORT_OPTIONS = [
    { value: 'latest', label: 'Latest', icon: Clock },
    { value: 'top-rated', label: 'Top Rated', icon: TrendingUp },
    { value: 'most-discussed', label: 'Most Discussed', icon: MessageSquare },
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListSchema) }} />

      <div className="bg-gradient-to-br from-navy-500 to-navy-700 text-white">
        <div className="container-forum py-10">
          <Breadcrumbs items={[{ label: city.name }]} />
          <div className="mt-4 flex flex-col sm:flex-row sm:items-end gap-4 justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="h-5 w-5 text-saffron-400" />
                {city.tier !== 'OTHER' && (
                  <Badge variant={city.tier === 'METRO' ? 'metro' : city.tier === 'TIER2' ? 'tier2' : 'tier1'} className="text-xs">
                    {city.tier === 'METRO' ? 'Metro City' : city.tier === 'TIER2' ? 'Tier 2 City' : 'Tier 1 City'}
                  </Badge>
                )}
              </div>
              <h1 className="font-heading text-3xl sm:text-4xl font-bold">{city.name} Property Forum</h1>
              <p className="mt-1 text-navy-200 text-sm">{city.state} · {city._count.topics} discussions</p>
              {priceAreas > 0 && (
                <Link href={`/${city.slug}/prices`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-saffron-300 hover:text-saffron-200">
                  Property prices by area ({priceAreas} areas) →
                </Link>
              )}
            </div>
            <div className="grid shrink-0 grid-cols-1 gap-2 sm:flex">
              <Link href="/review" className="btn-primary">
                <Star className="h-4 w-4" /> Review a project
              </Link>
              <Link href={`/community/ask?city=${city.slug}`} className="btn-secondary border-white/30 bg-white/10 text-white hover:bg-white/20">
                <HelpCircle className="h-4 w-4" /> Ask the community
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="container-forum py-8">
        {/* Property search */}
        {allTopicsForSearch.length > 0 && (
          <CityPropertySearch
            topics={allTopicsForSearch.map((t) => ({
              slug: t.slug,
              propertyName: t.propertyName,
              propertyType: t.propertyType,
              avgRating: Number(t.avgRating),
              ratingCount: t.ratingCount,
            }))}
            citySlug={city.slug}
            cityName={city.name}
          />
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          {/* Sort */}
          <div className="flex items-center gap-1 bg-neutral-100 rounded-lg p-1">
            {SORT_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const active = sort === opt.value
              return (
                <Link
                  key={opt.value}
                  href={`/${city.slug}?sort=${opt.value}${type ? `&type=${type}` : ''}`}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${active ? 'bg-white text-saffron-600 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}
                >
                  <Icon className="h-3.5 w-3.5" />{opt.label}
                </Link>
              )
            })}
          </div>

          {/* Property type filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link
              href={`/${city.slug}?sort=${sort}`}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${!type ? 'bg-saffron-500 text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
            >
              All Types
            </Link>
            {PROPERTY_TYPES.map((pt) => (
              <Link
                key={pt.value}
                href={`/${city.slug}?sort=${sort}&type=${pt.value}`}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${type === pt.value ? 'bg-saffron-500 text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
              >
                {pt.label}
              </Link>
            ))}
          </div>
        </div>

        {topics.length === 0 ? (
          <EmptyState
            title={`No discussions in ${city.name} yet`}
            description="Be the first to start a property discussion. Share your experience and help other buyers."
            action={{ label: 'Add a project', href: '/new-topic' }}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mb-8">
              {topics.map((topic, i) => (
                <TopicCard
                  key={topic.id}
                  topic={topic as TopicWithRelations}
                  priority={i < 4}
                />
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} basePath={`/${city.slug}`} preserveParams={{ sort, ...(type ? { type } : {}) }} />
          </>
        )}

        {cityPosts.length > 0 && (
          <section className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-heading text-xl font-bold text-navy-500">
                <HelpCircle className="h-5 w-5 text-saffron-500" /> {city.name}: from the community
              </h2>
              <Link href={`/community/ask?city=${city.slug}`} className="flex items-center gap-1 text-sm font-medium text-saffron-500 hover:text-saffron-600">
                Ask <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="card-base overflow-hidden">
              <div className="divide-y divide-neutral-100">
                {cityPosts.map((p) => <PostRow key={p.id} post={p} />)}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  )
}

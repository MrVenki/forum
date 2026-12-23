'use client'

import { useRouter } from 'next/navigation'
import { Clock, MessageSquare, TrendingUp } from 'lucide-react'
import { PROPERTY_TYPES } from '@/lib/constants/config'

const SORT_OPTIONS = [
  { value: 'latest', label: 'Latest', icon: Clock },
  { value: 'top-rated', label: 'Top Rated', icon: TrendingUp },
  { value: 'most-discussed', label: 'Most Discussed', icon: MessageSquare },
]

/**
 * Sort and property-type controls on a city page.
 * These are buttons, not links, on purpose: as links, every sort and type combination gave Google another
 * address with the same listings, and it crawled those copies instead of the property pages.
 */
export function CityFilters({ citySlug, sort, type }: { citySlug: string; sort: string; type: string }) {
  const router = useRouter()

  const go = (nextSort: string, nextType: string) => {
    const params = new URLSearchParams()
    if (nextSort !== 'latest') params.set('sort', nextSort)
    if (nextType) params.set('type', nextType)
    const qs = params.toString()
    router.push(`/${citySlug}${qs ? `?${qs}` : ''}`)
  }

  const typeClass = (active: boolean) =>
    `rounded-full px-3 py-1 text-xs font-medium transition-colors ${active ? 'bg-saffron-500 text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`

  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-6">
      {/* Sort */}
      <div className="flex items-center gap-1 bg-neutral-100 rounded-lg p-1">
        {SORT_OPTIONS.map((opt) => {
          const Icon = opt.icon
          const active = sort === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => go(opt.value, type)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${active ? 'bg-white text-saffron-600 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}
            >
              <Icon className="h-3.5 w-3.5" />{opt.label}
            </button>
          )
        })}
      </div>

      {/* Property type filter */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button type="button" aria-pressed={!type} onClick={() => go(sort, '')} className={typeClass(!type)}>
          All Types
        </button>
        {PROPERTY_TYPES.map((pt) => (
          <button key={pt.value} type="button" aria-pressed={type === pt.value} onClick={() => go(sort, pt.value)} className={typeClass(type === pt.value)}>
            {pt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

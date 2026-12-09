'use client'

import { useEffect, useRef, useState } from 'react'
import { Search, X, ChevronDown, MapPin, Loader2 } from 'lucide-react'

/** One search result from /api/places (see src/lib/places). */
export interface PlaceOption {
  value: string
  name: string
  state: string
  slug: string | null
  underCity?: string
  locality?: string
  topicCount?: number
}

interface CityPickerProps {
  value: PlaceOption | null
  onChange: (place: PlaceOption | null) => void
  error?: string
  id?: string
}

/** Searchable list of every Indian city and town (about 7,000), for choosing where a property is. */
export function CityPicker({ value, onChange, error, id }: CityPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceOption[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    function onMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  // Search as the user types (short pause so we don't ask on every key)
  useEffect(() => {
    if (!open) return
    const ctrl = new AbortController()
    setLoading(true)
    const t = setTimeout(() => {
      fetch(`/api/places?q=${encodeURIComponent(query.trim())}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((rows: PlaceOption[]) => { setResults(Array.isArray(rows) ? rows : []); setActive(0); setLoading(false) })
        .catch(() => {})
    }, query ? 150 : 0)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [query, open])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function choose(p: PlaceOption) {
    onChange(p)
    setOpen(false)
    setQuery('')
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); if (results[active]) choose(results[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  const label = value ? [value.name, value.state].filter(Boolean).join(', ') : 'Search your city or town…'

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors text-left ${
          open ? 'border-saffron-400 ring-2 ring-saffron-100'
            : error ? 'border-red-400 ring-2 ring-red-100'
            : 'border-neutral-300 hover:border-neutral-400'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapPin className={`h-4 w-4 shrink-0 ${value ? 'text-saffron-500' : 'text-neutral-400'}`} />
          <span className={`truncate ${value ? 'text-neutral-800 font-medium' : 'text-neutral-400'}`}>{label}</span>
        </span>
        <span className="flex items-center gap-1 shrink-0 ml-2">
          {value && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onChange(null) }}
              onKeyDown={(e) => e.key === 'Enter' && onChange(null)}
              className="p-0.5 rounded hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700"
              title="Clear"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown className={`h-4 w-4 text-neutral-400 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {value?.underCity && (
        <p className="mt-1.5 text-xs text-neutral-500">{value.name} is part of {value.underCity}, so it will be listed on the {value.underCity} page.</p>
      )}

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-neutral-200 bg-white shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-neutral-100">
            <label className="flex items-center gap-2 rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2">
              <Search className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Type a city or town, e.g. Mohali"
                aria-label="Search city or town"
                autoComplete="off"
                className="flex-1 bg-transparent text-base sm:text-sm outline-none text-neutral-800 placeholder:text-neutral-400"
              />
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />}
            </label>
          </div>
          <ul ref={listRef} className="max-h-64 overflow-y-auto py-1" role="listbox">
            {results.map((p, i) => (
              <li key={`${p.value}|${p.name}`} role="option" aria-selected={i === active} data-index={i}>
                <button
                  type="button"
                  onClick={() => choose(p)}
                  onMouseEnter={() => setActive(i)}
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${i === active ? 'bg-saffron-50 text-saffron-700' : 'text-neutral-700'}`}
                >
                  <span className="font-medium">{p.name}</span>
                  <span className="text-neutral-400">, {p.state}</span>
                  {p.underCity ? (
                    <span className="block text-xs text-neutral-400">Part of {p.underCity}</span>
                  ) : p.topicCount ? (
                    <span className="block text-xs text-neutral-400">{p.topicCount} discussion{p.topicCount === 1 ? '' : 's'}</span>
                  ) : null}
                </button>
              </li>
            ))}
            {!loading && results.length === 0 && (
              <li className="px-4 py-4 text-sm text-neutral-500">
                No town matches &ldquo;{query}&rdquo;. Try another spelling, or pick the nearest town and write your village or area in the address.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

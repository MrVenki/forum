'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, Loader2, Trash2 } from 'lucide-react'
import { ImageUploader } from '@/components/shared/ImageUploader'
import { NEWS_CATEGORIES } from '@/lib/newsCategories'

export interface NewsDraft {
  id?: string
  slug?: string
  title: string
  summary: string
  body: string
  category: string
  cityId: string
  imageUrl: string
  imageAlt: string
  sources: string
  authorName: string
  isPublished: boolean
  wasPublished: boolean
}

const count = (s: string, min: number, max: number) => (
  <span className={s.trim().length < min || s.trim().length > max ? 'text-amber-700' : 'text-neutral-400'}>
    {s.trim().length}/{max}
  </span>
)

export function NewsEditor({ initial, cities, notice = '' }: { initial: NewsDraft; cities: { id: string; name: string }[]; notice?: string }) {
  const router = useRouter()
  const [d, setD] = useState(initial)
  const [busy, setBusy] = useState<'' | 'draft' | 'publish' | 'delete'>('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(notice)
  const set = <K extends keyof NewsDraft>(k: K, v: NewsDraft[K]) => {
    setD((p) => ({ ...p, [k]: v }))
    setSaved('')
  }

  async function save(publish: boolean) {
    setBusy(publish ? 'publish' : 'draft')
    setError('')
    setSaved('')
    try {
      const res = await fetch(d.id ? `/api/admin/news/${d.id}` : '/api/admin/news', {
        method: d.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...d, isPublished: publish }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not save. Please try again.')
      setD((p) => ({ ...p, id: data.id, slug: data.slug, isPublished: data.isPublished, wasPublished: p.wasPublished || data.isPublished }))
      setSaved(publish ? 'Published.' : d.isPublished ? 'Unpublished and saved as a draft.' : 'Draft saved.')
      if (!d.id) router.replace(`/admin/news/${data.id}?saved=${data.isPublished ? 'published' : 'draft'}`)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
    } finally {
      setBusy('')
    }
  }

  async function remove() {
    if (!d.id) return
    setBusy('delete')
    setError('')
    try {
      const res = await fetch(`/api/admin/news/${d.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Could not delete.')
      router.push('/admin/news')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete.')
      setBusy('')
    }
  }

  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <label className="mb-1 flex justify-between text-sm font-semibold text-neutral-700" htmlFor="news-title">
          Headline {count(d.title, 15, 140)}
        </label>
        <input id="news-title" className="input-field text-lg font-semibold" value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="Possession delays: 4 in 10 Hyderabad projects reviewed this year are late" />
        {d.wasPublished && d.slug && <p className="mt-1 text-xs text-neutral-500">Address stays /news/{d.slug} even if you change the headline.</p>}
      </div>

      <div>
        <label className="mb-1 flex justify-between text-sm font-semibold text-neutral-700" htmlFor="news-summary">
          Summary (shown under the headline and in Google) {count(d.summary, 40, 300)}
        </label>
        <textarea id="news-summary" className="input-field min-h-[80px]" value={d.summary} onChange={(e) => set('summary', e.target.value)} placeholder="One or two sentences with the main finding." />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-semibold text-neutral-700" htmlFor="news-category">Section</label>
          <select id="news-category" className="input-field" value={d.category} onChange={(e) => set('category', e.target.value)}>
            {NEWS_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-neutral-700" htmlFor="news-city">City (optional)</label>
          <select id="news-city" className="input-field" value={d.cityId} onChange={(e) => set('cityId', e.target.value)}>
            <option value="">All India</option>
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 flex justify-between text-sm font-semibold text-neutral-700" htmlFor="news-body">
          Article <span className="font-normal text-neutral-400">{d.body.trim().split(/\s+/).filter(Boolean).length} words</span>
        </label>
        <textarea id="news-body" className="input-field min-h-[360px] font-mono text-sm leading-relaxed" value={d.body} onChange={(e) => set('body', e.target.value)} />
        <p className="mt-1 text-xs text-neutral-500">
          Leave a blank line between paragraphs. <code>## </code> starts a sub-heading, <code>- </code> a bullet, <code>&gt; </code> a quote.
          <code> **bold**</code> and <code>[link text](https://...)</code> also work.
        </p>
      </div>

      <div>
        <p className="mb-1 text-sm font-semibold text-neutral-700">Photo (optional)</p>
        <ImageUploader
          value={d.imageUrl ? [{ url: d.imageUrl, publicId: '' }] : []}
          onChange={(imgs) => set('imageUrl', imgs[0]?.url ?? '')}
          maxFiles={1}
        />
        {d.imageUrl && (
          <input className="input-field mt-2" value={d.imageAlt} onChange={(e) => set('imageAlt', e.target.value)} placeholder="Caption: what the photo shows, and who took it" />
        )}
        <p className="mt-1 text-xs text-neutral-500">Use only photos you took or have the right to use. A wide photo, at least 1200px across, works best in Google.</p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-semibold text-neutral-700" htmlFor="news-sources">Sources (optional, one per line)</label>
        <textarea id="news-sources" className="input-field min-h-[80px] text-sm" value={d.sources} onChange={(e) => set('sources', e.target.value)} placeholder={'TS RERA order dated 2 Dec 2026 | https://...\nIndiaPropertyTalk reviews, Jan to Nov 2026'} />
      </div>

      <div className="sm:w-1/2">
        <label className="mb-1 block text-sm font-semibold text-neutral-700" htmlFor="news-author">Byline</label>
        <input id="news-author" className="input-field" value={d.authorName} onChange={(e) => set('authorName', e.target.value)} />
      </div>

      {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {saved && <p className="rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saved}</p>}

      <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-4">
        <button type="button" disabled={!!busy} onClick={() => save(true)} className="btn-primary">
          {busy === 'publish' && <Loader2 className="h-4 w-4 animate-spin" />} {d.isPublished ? 'Save changes' : 'Publish'}
        </button>
        <button type="button" disabled={!!busy} onClick={() => save(false)} className="btn-secondary">
          {busy === 'draft' && <Loader2 className="h-4 w-4 animate-spin" />} {d.isPublished ? 'Unpublish' : 'Save draft'}
        </button>
        {d.id && (
          <Link href={d.isPublished && d.slug ? `/news/${d.slug}` : `/admin/news/${d.id}/preview`} target="_blank" className="inline-flex items-center gap-1.5 px-2 text-sm font-medium text-saffron-600 hover:underline">
            <Eye className="h-4 w-4" /> {d.isPublished ? 'View live' : 'Preview'}
          </Link>
        )}
        {d.id && (
          <span className="ml-auto">
            {confirmDelete ? (
              <span className="inline-flex items-center gap-2 text-sm">
                Delete for good?
                <button type="button" disabled={!!busy} onClick={remove} className="font-semibold text-red-600 hover:underline">Yes, delete</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="text-neutral-500 hover:underline">Cancel</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-red-600">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </span>
        )}
      </div>
    </div>
  )
}

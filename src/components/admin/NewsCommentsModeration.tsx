'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from '@/hooks/use-toast'
import { formatRelativeTime } from '@/lib/utils/format'

export interface NewsModItem {
  id: string
  articleSlug: string
  articleTitle: string
  text: string
  author: string
  createdAt: string
  isHidden: boolean
  reports: { reason: string; count: number }[]
}

function Row({ item, startEditing }: { item: NewsModItem; startEditing?: boolean }) {
  const router = useRouter()
  const [editing, setEditing] = useState(Boolean(startEditing))
  const [text, setText] = useState(item.text)
  const [busy, setBusy] = useState(false)
  const [gone, setGone] = useState(false)

  async function send(body: Record<string, unknown>, done: string) {
    setBusy(true)
    const res = await fetch(`/api/admin/news-comments/${item.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return toast({ title: data.error || 'Could not save', variant: 'destructive' })
    toast({ title: done })
    if (body.action === 'delete') setGone(true)
    setEditing(false)
    router.refresh()
  }

  if (gone) return null
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
        <span className="font-semibold text-neutral-700">{item.author}</span>
        <span>{formatRelativeTime(item.createdAt)}</span>
        <span>on <Link href={`/news/${item.articleSlug}#comment-${item.id}`} target="_blank" className="text-saffron-600 hover:underline">{item.articleTitle}</Link></span>
        {item.isHidden && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">Hidden</span>}
        {item.reports.map((r) => <span key={r.reason} className="rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700">{r.reason} × {r.count}</span>)}
      </div>
      {editing ? (
        <textarea value={text} onChange={(e) => setText(e.target.value)} className="input-field mt-2 min-h-[100px] text-sm" />
      ) : (
        <p className="mt-2 whitespace-pre-line text-sm text-neutral-700">{item.text}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {editing ? (
          <>
            <button type="button" disabled={busy} onClick={() => send({ content: text }, 'Saved. Readers see an "edited by a moderator" note.')} className="btn-primary px-4 py-1.5">Save wording</button>
            <button type="button" onClick={() => { setEditing(false); setText(item.text) }} className="btn-secondary px-4 py-1.5">Cancel</button>
          </>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className="btn-secondary px-4 py-1.5">Edit wording</button>
        )}
        {item.isHidden ? (
          <button type="button" disabled={busy} onClick={() => send({ action: 'restore' }, 'Restored')} className="btn-secondary px-4 py-1.5">Restore</button>
        ) : (
          <button type="button" disabled={busy} onClick={() => send({ action: 'hide' }, 'Hidden')} className="btn-secondary px-4 py-1.5">Hide</button>
        )}
        <button type="button" disabled={busy} onClick={() => send({ action: 'delete' }, 'Deleted')} className="px-3 py-1.5 font-semibold text-red-600 hover:underline">Delete</button>
      </div>
    </div>
  )
}

export function NewsCommentsModeration({ items, startEditing }: { items: NewsModItem[]; startEditing?: boolean }) {
  return <div className="space-y-3">{items.map((i) => <Row key={i.id} item={i} startEditing={startEditing} />)}</div>
}

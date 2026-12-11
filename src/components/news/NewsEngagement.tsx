'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { CornerDownRight, Flag, MessageSquare, ThumbsUp } from 'lucide-react'
import { TurnstileWidget } from '@/components/shared/TurnstileWidget'
import { SignInDialog } from '@/components/auth/SignInDialog'
import { AdminEditLink, ModeratorEditedNote } from '@/components/admin/AdminEditLink'
import { NEWS_REACTIONS } from '@/lib/newsCategories'
import type { NewsCommentItem } from '@/lib/newsComments'
import { formatRelativeTime } from '@/lib/utils/format'
import { cn } from '@/lib/utils/cn'
import { toast } from '@/hooks/use-toast'

const handle = (u: NewsCommentItem['user']) => (u.username ? `@${u.username}` : u.name || 'Member')

/* ── Reactions ─────────────────────────────────────────────────────────────── */

function Reactions({ articleId, counts, setCounts, mine, setMine, onNeedSignIn }: {
  articleId: string
  counts: Record<string, number>
  setCounts: (c: Record<string, number>) => void
  mine: string | null
  setMine: (m: string | null) => void
  onNeedSignIn: () => void
}) {
  const { data: session } = useSession()
  const [busy, setBusy] = useState(false)

  async function react(key: string) {
    if (!session) return onNeedSignIn()
    setBusy(true)
    // Show the change at once; the server's counts replace it
    const prev = { counts, mine }
    const next = { ...counts }
    if (mine) next[mine] = Math.max(0, (next[mine] ?? 0) - 1)
    if (mine !== key) next[key] = (next[key] ?? 0) + 1
    setCounts(next)
    setMine(mine === key ? null : key)
    const res = await fetch(`/api/news/${articleId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reaction: key }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      setCounts(prev.counts)
      setMine(prev.mine)
      return toast({ title: data.error || 'Could not save your reaction', variant: 'destructive' })
    }
    setCounts(data.counts)
    setMine(data.mine)
  }

  return (
    <div>
      <p className="text-sm font-semibold text-neutral-700">What did you think of this story?</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {NEWS_REACTIONS.map((r) => {
          const on = mine === r.key
          return (
            <button
              key={r.key}
              type="button"
              disabled={busy}
              onClick={() => react(r.key)}
              aria-pressed={on}
              className={cn(
                'inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                on ? 'border-saffron-400 bg-saffron-50 text-saffron-700' : 'border-neutral-200 bg-white text-neutral-700 hover:border-saffron-300 hover:bg-saffron-50/50',
              )}
            >
              <span aria-hidden="true" className="text-base leading-none">{r.emoji}</span>
              {r.label}
              <span className={cn('tabular-nums', on ? 'text-saffron-600' : 'text-neutral-400')}>{counts[r.key] ?? 0}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ── Comment box ───────────────────────────────────────────────────────────── */

function Composer({ articleId, parentId, label, placeholder, autoFocus, onPosted, onCancel, onNeedSignIn }: {
  articleId: string
  parentId?: string
  label: string
  placeholder: string
  autoFocus?: boolean
  onPosted: (c: NewsCommentItem) => void
  onCancel?: () => void
  onNeedSignIn: () => void
}) {
  const { data: session } = useSession()
  const draftKey = `ipt_ndraft_${articleId}_${parentId ?? 'top'}`
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [cfToken, setCfToken] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey)
      if (saved) setText(saved)
    } catch {
      // storage blocked
    }
    if (autoFocus) requestAnimationFrame(() => ref.current?.focus())
  }, [draftKey, autoFocus])

  function change(v: string) {
    setText(v)
    try {
      if (v) localStorage.setItem(draftKey, v)
      else localStorage.removeItem(draftKey)
    } catch {
      // storage blocked
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (text.trim().length < 10) return toast({ title: 'Write at least 10 characters', variant: 'destructive' })
    // What they typed is kept in this browser, so signing in loses nothing
    if (!session) return onNeedSignIn()
    setBusy(true)
    const res = await fetch(`/api/news/${articleId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.trim(), parentId: parentId ?? null, cfToken }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return toast({ title: data.error || 'Could not post', variant: 'destructive' })
    change('')
    onPosted(data)
    toast({ title: 'Comment posted.' })
  }

  const id = `news-composer-${parentId ?? 'top'}`
  return (
    <form onSubmit={submit} className="space-y-2">
      <label className="block text-sm font-semibold text-neutral-800" htmlFor={id}>{label}</label>
      <TurnstileWidget onSuccess={setCfToken} onExpire={() => setCfToken('')} />
      <textarea id={id} ref={ref} value={text} onChange={(e) => change(e.target.value)} placeholder={placeholder} maxLength={5000} className="input-field min-h-[90px]" />
      <div className="flex items-center justify-end gap-2">
        {!session && <span className="mr-auto text-xs text-neutral-500">You will be asked to sign in. What you typed stays here.</span>}
        {onCancel && <button type="button" onClick={onCancel} className="btn-secondary px-4 py-2">Cancel</button>}
        <button type="submit" disabled={busy} className="btn-primary px-8">{busy ? 'Posting…' : 'Post'}</button>
      </div>
    </form>
  )
}

/* ── Report ────────────────────────────────────────────────────────────────── */

const REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'promotion', label: 'Advertising or self-promotion' },
  { value: 'abusive', label: 'Abusive or personal attack' },
  { value: 'false', label: 'False or misleading' },
  { value: 'other', label: 'Something else' },
]

function ReportButton({ commentId, onNeedSignIn }: { commentId: string; onNeedSignIn: () => void }) {
  const { data: session } = useSession()
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)

  async function report(reason: string) {
    setOpen(false)
    const res = await fetch(`/api/news/comments/${commentId}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return toast({ title: data.error || 'Could not send the report', variant: 'destructive' })
    setDone(true)
    toast({ title: 'Thanks. A moderator will take a look.' })
  }

  if (done) return <span className="inline-flex items-center gap-1 text-neutral-400"><Flag className="h-3.5 w-3.5" /> Reported</span>
  return (
    <span className="relative">
      <button type="button" onClick={() => (session ? setOpen((v) => !v) : onNeedSignIn())} aria-expanded={open} className="inline-flex items-center gap-1 hover:text-neutral-800">
        <Flag className="h-3.5 w-3.5" /> Report
      </button>
      {open && (
        <span className="absolute bottom-full right-0 z-20 mb-1 block w-56 rounded-lg border border-neutral-200 bg-white py-1 text-left shadow-lg">
          {REASONS.map((r) => (
            <button key={r.value} type="button" onClick={() => report(r.value)} className="block w-full px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-50">{r.label}</button>
          ))}
        </span>
      )}
    </span>
  )
}

/* ── Everything under the article ─────────────────────────────────────────── */

export function NewsEngagement({ articleId, initialComments, initialCounts, editedIds = [] }: {
  articleId: string
  initialComments: NewsCommentItem[]
  initialCounts: Record<string, number>
  editedIds?: string[]
}) {
  const { data: session, status } = useSession()
  const [comments, setComments] = useState(initialComments)
  const [counts, setCounts] = useState(initialCounts)
  const [mine, setMine] = useState<string | null>(null)
  const [helpful, setHelpful] = useState<Set<string>>(new Set())
  const [helpfulCounts, setHelpfulCounts] = useState<Record<string, number>>(() => Object.fromEntries(initialComments.map((c) => [c.id, c.helpfulCount])))
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [signInOpen, setSignInOpen] = useState(false)
  const needSignIn = useCallback(() => setSignInOpen(true), [])
  const edited = new Set(editedIds)

  useEffect(() => {
    if (status !== 'authenticated') return
    fetch(`/api/news/${articleId}/reactions`)
      .then((r) => (r.ok ? r.json() : { mine: null, helpful: [] }))
      .then((d) => {
        setMine(d.mine ?? null)
        setHelpful(new Set(d.helpful ?? []))
      })
      .catch(() => {})
  }, [status, articleId])

  async function toggleHelpful(id: string) {
    if (!session) return needSignIn()
    const res = await fetch(`/api/news/comments/${id}/helpful`, { method: 'POST' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return toast({ title: data.error || 'Could not save your vote', variant: 'destructive' })
    setHelpfulCounts((m) => ({ ...m, [id]: data.helpfulCount }))
    setHelpful((s) => { const n = new Set(s); if (data.voted) n.add(id); else n.delete(id); return n })
  }

  function added(c: NewsCommentItem) {
    setComments((list) => [...list, c])
    setHelpfulCounts((m) => ({ ...m, [c.id]: 0 }))
  }

  const top = comments.filter((c) => !c.parentId)
  const childrenOf = (id: string) => comments.filter((c) => c.parentId === id)

  function item(c: NewsCommentItem, nested: boolean) {
    const voted = helpful.has(c.id)
    return (
      <div key={c.id} id={`comment-${c.id}`} className={cn(nested ? 'mt-3 border-l-2 border-neutral-100 pl-4' : 'border-t border-neutral-100 py-4 first:border-t-0')}>
        <div className="flex flex-wrap items-center gap-2">
          <div className={cn('flex items-center justify-center rounded-full bg-saffron-100 font-bold text-saffron-700', nested ? 'h-6 w-6 text-[10px]' : 'h-8 w-8 text-xs')}>
            {handle(c.user).replace('@', '').charAt(0).toUpperCase()}
          </div>
          <span className="text-sm font-semibold text-neutral-800">{handle(c.user)}</span>
          <time className="text-xs text-neutral-400" dateTime={c.createdAt}>{formatRelativeTime(c.createdAt)}</time>
          <AdminEditLink href={`/admin/news/comments?edit=${c.id}`} className="ml-auto" />
        </div>
        <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-neutral-700">{c.content}</p>
        {edited.has(c.id) && <ModeratorEditedNote />}
        <div className="mt-3 flex items-center gap-4 text-xs font-medium text-neutral-500">
          <button type="button" onClick={() => toggleHelpful(c.id)} aria-pressed={voted} className={cn('inline-flex items-center gap-1 hover:text-neutral-800', voted && 'font-semibold text-teal-dark')}>
            <ThumbsUp className="h-3.5 w-3.5" /> Helpful · {helpfulCounts[c.id] ?? c.helpfulCount}
          </button>
          <button type="button" onClick={() => setReplyingTo((v) => (v === c.id ? null : c.id))} className="inline-flex items-center gap-1 hover:text-neutral-800">
            <CornerDownRight className="h-3.5 w-3.5" /> Reply
          </button>
          <span className="ml-auto"><ReportButton commentId={c.id} onNeedSignIn={needSignIn} /></span>
        </div>
        {!nested && childrenOf(c.id).map((r) => item(r, true))}
        {replyingTo === c.id && (
          <div className="mt-3 border-l-2 border-saffron-200 pl-4">
            <Composer
              articleId={articleId}
              parentId={c.id}
              label={`Reply to ${handle(c.user)}`}
              placeholder="Write your reply…"
              autoFocus
              onPosted={(n) => { added(n); setReplyingTo(null) }}
              onCancel={() => setReplyingTo(null)}
              onNeedSignIn={needSignIn}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <section className="mt-8 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5" aria-label="Reactions">
        <Reactions articleId={articleId} counts={counts} setCounts={setCounts} mine={mine} setMine={setMine} onNeedSignIn={needSignIn} />
      </section>

      <section id="comments" className="card-base mt-6 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-navy-500">
          <MessageSquare className="h-5 w-5 text-saffron-500" />
          {comments.length === 0 ? 'Comments' : `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}`}
        </h2>
        {comments.length === 0 && <p className="mt-1 text-sm text-neutral-500">Be the first to comment. Seen this in your city or project? Tell other buyers.</p>}
        <div className="mt-1">{top.map((c) => item(c, false))}</div>
        <div className="border-t border-neutral-100 pt-4">
          <Composer
            articleId={articleId}
            label="Your comment"
            placeholder="Add what you know or have seen. Please keep it civil, and no phone numbers."
            onPosted={added}
            onNeedSignIn={needSignIn}
          />
        </div>
      </section>

      <SignInDialog
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        onSignedIn={() => setSignInOpen(false)}
        callbackUrl={typeof window === 'undefined' ? '/' : window.location.pathname}
        title="Sign in to continue"
        subtitle="It takes a few seconds. You will come straight back to this story."
      />
    </>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { ExternalLink, Instagram, Loader2 } from 'lucide-react'

interface State {
  configured: boolean
  autopost: boolean
  text: string
  custom: boolean
  slides: number
  caption: string
  version: number
  status: 'draft' | 'queued' | 'posting' | 'posted' | 'failed' | 'skipped' | null
  scheduledFor: string | null
  permalink: string | null
  error: string | null
  isPublished: boolean
}

const istTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Instagram slides and posting status for one article, under the article editor. */
export function InstagramPanel({ articleId }: { articleId: string }) {
  const [s, setS] = useState<State | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<'' | 'save' | 'post' | 'reset'>('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  async function call(body?: object) {
    const res = await fetch(`/api/admin/news/${articleId}/instagram`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
    setS(data)
    setText(data.text)
    return data as State
  }

  useEffect(() => {
    call().catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleId])

  // Keep the status fresh while a post is waiting or going out
  useEffect(() => {
    if (s?.status !== 'queued' && s?.status !== 'posting') return
    const t = setInterval(() => call().catch(() => {}), 20000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.status])

  async function act(kind: 'save' | 'post' | 'reset') {
    setBusy(kind)
    setError('')
    setNote('')
    try {
      const body = kind === 'save' ? { text } : kind === 'post' ? { text, action: 'post' } : { action: 'reset' }
      const r = await call(body)
      setNote(kind === 'save' ? 'Slides saved. The preview below is updated.' : kind === 'post' ? 'Queued. It goes out within a couple of minutes.' : 'Back to automatic slides.')
      if (r.status === 'failed') setError(r.error || 'Posting failed.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy('')
    }
  }

  if (!s) {
    return (
      <section className="max-w-3xl rounded-xl border border-neutral-200 bg-white p-4 text-sm text-neutral-500">
        {error || 'Loading Instagram…'}
      </section>
    )
  }

  const posted = s.status === 'posted'
  const locked = posted || s.status === 'posting'
  const statusLine =
    !s.configured ? 'Instagram is not set up on the server yet, so nothing will be posted.'
    : posted ? 'Posted to Instagram.'
    : s.status === 'posting' ? 'Posting to Instagram now…'
    : s.status === 'queued' && s.scheduledFor ? `Will post to Instagram at ${istTime(s.scheduledFor)}. Edit the slides before then if needed.`
    : s.status === 'failed' ? 'Instagram post failed.'
    : s.status === 'skipped' ? 'Not posted: the article was unpublished.'
    : s.isPublished ? 'Not posted to Instagram.'
    : s.autopost ? 'Posts to Instagram automatically about 10 minutes after you publish (7 AM to 11 PM).'
    : 'Automatic posting is switched off. Use "Post now" after publishing.'

  return (
    <section className="max-w-3xl space-y-4 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-navy-500">
          <Instagram className="h-5 w-5 text-saffron-600" aria-hidden /> Instagram
        </h2>
        {posted && s.permalink && (
          <a href={s.permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-saffron-700 hover:underline">
            View post <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        )}
      </div>
      <p className={`text-sm ${s.status === 'failed' ? 'text-red-700' : 'text-neutral-600'}`}>{statusLine}</p>
      {s.status === 'failed' && s.error && <p className="break-words rounded-lg bg-red-50 p-3 text-sm text-red-800">{s.error}</p>}
      {s.status === 'queued' && s.error && <p className="break-words rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Last try failed ({s.error}). It will try again automatically.</p>}

      <div>
        <p className="mb-2 text-sm font-semibold text-neutral-700">
          Preview ({s.slides} slides{s.custom ? '' : ', made automatically from the article'})
        </p>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {Array.from({ length: s.slides }, (_, i) => {
            const src = `/api/instagram/slide/${articleId}/${i + 1}?v=${s.version}`
            return (
              <a key={`${s.version}-${i}`} href={src} target="_blank" rel="noopener noreferrer" className="shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Slide ${i + 1}`} width={144} height={180} loading="lazy" className="h-[180px] w-[144px] rounded-md border border-neutral-200 bg-neutral-100 object-cover" />
              </a>
            )
          })}
        </div>
      </div>

      {!locked && (
        <div>
          <label htmlFor="ig-slides" className="mb-1 block text-sm font-semibold text-neutral-700">Slide text and caption</label>
          <textarea id="ig-slides" className="input-field min-h-[320px] font-mono text-sm leading-relaxed" value={text} onChange={(e) => { setText(e.target.value); setNote('') }} spellCheck />
          <p className="mt-1 text-xs leading-relaxed text-neutral-500">
            <b>cover-number</b> is the big figure on the cover (leave empty for none). Each <b># Tag | Heading</b> line starts a slide (up to 3), with up to 3 points as <b>Bold part | rest</b>.
            Everything after <b>caption:</b> is the Instagram caption (5 hashtags at most).
          </p>
        </div>
      )}
      {locked && (
        <div>
          <p className="mb-1 text-sm font-semibold text-neutral-700">Caption</p>
          <p className="whitespace-pre-line break-words rounded-lg bg-neutral-50 p-3 text-sm text-neutral-700">{s.caption}</p>
        </div>
      )}

      {error && s.status !== 'failed' && <p className="text-sm text-red-700">{error}</p>}
      {note && <p className="text-sm text-emerald-700">{note}</p>}

      {!locked && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => act('save')} disabled={!!busy} className="btn-secondary">
            {busy === 'save' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save slides
          </button>
          {s.custom && (
            <button type="button" onClick={() => act('reset')} disabled={!!busy} className="btn-secondary">
              {busy === 'reset' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Use automatic slides
            </button>
          )}
          {s.configured && s.isPublished && (
            <button type="button" onClick={() => act('post')} disabled={!!busy} className="btn-primary">
              {busy === 'post' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} {s.status === 'failed' ? 'Retry posting' : 'Post now'}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { Check, Link as LinkIcon, Share2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

// Brand glyphs from Simple Icons (CC0-1.0)
const ICONS = {
  whatsapp:
    'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  facebook:
    'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
  linkedin:
    'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
}

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="h-4 w-4 fill-current">
      <path d={d} />
    </svg>
  )
}

/**
 * Share buttons for an article: WhatsApp first (most Indian readers share there), then X,
 * Facebook, LinkedIn and copy link. On phones the system share sheet is offered too.
 */
export function NewsShareBar({ url, title, compact = false, className }: { url: string; title: string; compact?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false)
  const [canNative, setCanNative] = useState(false)
  useEffect(() => setCanNative(typeof navigator !== 'undefined' && typeof navigator.share === 'function'), [])

  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)
  const links = [
    { key: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`, cls: 'text-emerald-600 hover:border-emerald-300 hover:bg-emerald-50' },
    { key: 'x', label: 'X', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}`, cls: 'text-neutral-900 hover:border-neutral-400 hover:bg-neutral-50' },
    { key: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, cls: 'text-[#1877F2] hover:border-blue-300 hover:bg-blue-50' },
    { key: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, cls: 'text-[#0A66C2] hover:border-blue-300 hover:bg-blue-50' },
  ] as const

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const el = document.createElement('input')
      el.value = url
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  async function native() {
    try {
      await navigator.share({ title, url })
    } catch {
      // dismissed
    }
  }

  const btn = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white text-sm font-semibold shadow-sm transition-colors'
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {!compact && <span className="mr-1 hidden text-sm font-semibold text-neutral-700 sm:inline">Share</span>}
      {links.map((l) => (
        <a
          key={l.key}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share on ${l.label}`}
          title={`Share on ${l.label}`}
          className={cn(
            btn,
            l.cls,
            l.key === 'whatsapp' && !compact ? 'px-3' : 'w-9',
            // On phones the system share sheet already offers these, so the row stays on one line
            !compact && canNative && l.key !== 'whatsapp' && 'hidden sm:inline-flex',
          )}
        >
          <Glyph d={ICONS[l.key]} />
          {l.key === 'whatsapp' && !compact && <span>WhatsApp</span>}
        </a>
      ))}
      <button type="button" onClick={copy} aria-label="Copy link" title="Copy link" className={cn(btn, 'w-9 text-neutral-600 hover:border-saffron-300 hover:text-saffron-700', copied && 'border-emerald-300 bg-emerald-50 text-emerald-700')}>
        {copied ? <Check className="h-4 w-4" /> : <LinkIcon className="h-4 w-4" />}
      </button>
      {canNative && (
        <button type="button" onClick={native} aria-label="More ways to share" title="More ways to share" className={cn(btn, 'w-9 text-neutral-600 hover:border-saffron-300 hover:text-saffron-700')}>
          <Share2 className="h-4 w-4" />
        </button>
      )}
      {copied && <span className="text-xs font-medium text-emerald-700" role="status">Link copied</span>}
    </div>
  )
}

'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'

/**
 * A page's script file failed to download: a flaky mobile connection, or a tab opened before the
 * last deploy asking for files that no longer exist. A full reload fixes both.
 */
function isLoadError(error: Error) {
  const text = `${error?.name ?? ''} ${error?.message ?? ''}`
  return /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(text)
}

const RELOAD_KEY = 'ipt_chunk_reload'

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error)
    if (!isLoadError(error)) return
    // Reload once on its own; if the same page fails again within a minute, show this screen.
    try {
      const last = JSON.parse(sessionStorage.getItem(RELOAD_KEY) || 'null') as { url: string; at: number } | null
      if (last && last.url === window.location.href && Date.now() - last.at < 60_000) return
      sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ url: window.location.href, at: Date.now() }))
    } catch {
      return // storage blocked: can't guard against a reload loop, so leave it to the Try Again button
    }
    window.location.reload()
  }, [error])

  function tryAgain() {
    // A full reload also fixes missing script files, which reset() alone cannot.
    if (isLoadError(error)) window.location.reload()
    else reset()
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center p-8">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 mb-6">
        <AlertCircle className="h-8 w-8 text-red-500" />
      </div>
      <h1 className="font-heading text-2xl font-bold text-navy-500">Something went wrong</h1>
      <p className="mt-2 text-neutral-500 max-w-sm">An unexpected error occurred. Please try again.</p>
      <div className="mt-6 flex gap-3">
        <button onClick={tryAgain} className="btn-primary">Try Again</button>
        <Link href="/" className="btn-secondary">Go Home</Link>
      </div>
    </div>
  )
}

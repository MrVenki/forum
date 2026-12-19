import Link from 'next/link'
import { ChevronRight, Home } from 'lucide-react'
import { SITE_CONFIG } from '@/lib/constants/config'
import { safeJsonLd } from '@/lib/utils/jsonLd'

interface BreadcrumbItem {
  label: string
  href?: string
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[]
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  const all = [{ label: 'Home', href: '/' }, ...items]

  // The single BreadcrumbList for the page. Pages should not emit their own copy.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.label,
      ...(item.href ? { item: item.href === '/' ? SITE_CONFIG.url : `${SITE_CONFIG.url}${item.href}` } : {}),
    })),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <nav aria-label="breadcrumb">
        <ol className="flex min-w-0 items-center gap-1 overflow-hidden text-sm text-neutral-500">
          {all.map((item, i) => (
            <li key={i} className={`flex items-center gap-1 ${i === all.length - 1 ? 'min-w-0' : 'max-w-[50%] shrink-0'}`}>
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-neutral-300 shrink-0" />}
              {item.href && i < all.length - 1 ? (
                <Link href={item.href} title={i === 0 ? undefined : item.label} className="hover:text-saffron-500 transition-colors flex min-w-0 items-center gap-1">
                  {i === 0 && <Home className="h-3.5 w-3.5" />}
                  {i === 0 ? <span className="sr-only">Home</span> : <span className="truncate">{item.label}</span>}
                </Link>
              ) : (
                <span title={i === 0 ? undefined : item.label} className="font-medium text-neutral-700 flex min-w-0 items-center gap-1">
                  {i === 0 && <Home className="h-3.5 w-3.5" />}
                  {i === 0 ? <span className="sr-only">Home</span> : <span className="truncate">{item.label}</span>}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  )
}

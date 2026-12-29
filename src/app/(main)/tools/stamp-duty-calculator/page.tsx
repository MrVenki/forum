import type { Metadata } from 'next'
import { StampDutyCalculator } from '@/components/tools/StampDutyCalculator'
import { Breadcrumbs } from '@/components/layout/Breadcrumbs'
import { FileText } from 'lucide-react'
import { SITE_CONFIG } from '@/lib/constants/config'
import { safeJsonLd } from '@/lib/utils/jsonLd'
import {
  CHECKED_ON, STATE_COUNT, calculate, formatPercent, formatRupees,
  type Buyer, type StateKey,
} from '@/lib/stampDuty'

export const metadata: Metadata = {
  title: `Stamp Duty Calculator India ${new Date().getFullYear()} — ${STATE_COUNT} States`,
  description: `Work out stamp duty and registration charges for a flat in ${STATE_COUNT} states, including Maharashtra, Karnataka, Delhi and UP. Rates checked on ${CHECKED_ON}, with sources.`,
  alternates: { canonical: `${SITE_CONFIG.url}/tools/stamp-duty-calculator` },
  openGraph: {
    title: `Stamp Duty Calculator India ${new Date().getFullYear()}`,
    description: `Stamp duty and registration charge estimates for ${STATE_COUNT} Indian states. Know the full cost before you register.`,
    url: `${SITE_CONFIG.url}/tools/stamp-duty-calculator`,
  },
}

const ONE_CRORE = 1_00_00_000

/** Figures in the text come from the calculator, so the two cannot disagree. */
function figures(state: StateKey, buyer: Buyer, choice?: string, value = ONE_CRORE) {
  const r = calculate({ state, buyer, choice, value })
  if (r.status !== 'ok') throw new Error(`No confirmed stamp duty rate for ${state}`)
  return {
    total: formatPercent(r.percent),
    duty: formatPercent((r.lines[0].amount / value) * 100),
    registration: formatRupees(r.lines[r.lines.length - 1].amount),
  }
}

const highest = figures('TN', 'man', 'resale').total
const lowest = figures('GJ', 'woman').total
const manVsWoman = (state: StateKey) => `${figures(state, 'woman').duty} instead of ${figures(state, 'man').duty}`

const FAQS = [
  {
    q: 'What is the stamp duty on a flat in Maharashtra?',
    a: `In Mumbai, stamp duty is ${figures('MH', 'man', 'mumbai').duty}. This already includes the 1% metro cess. It is ${figures('MH', 'woman', 'mumbai').duty} if the flat is in a woman's name alone. In Pune, Thane and Nagpur it is ${figures('MH', 'man', 'pune').duty}, or ${figures('MH', 'woman', 'pune').duty} in a woman's name alone. Registration is 1% of the value, up to a maximum of ${figures('MH', 'man').registration}.`,
  },
  {
    q: 'Do women pay less stamp duty in India?',
    a: `In some states. Of the ${STATE_COUNT} states here, 6 charge women less stamp duty. On a ₹1 crore flat the rates are: Maharashtra (Mumbai) ${manVsWoman('MH')}, Delhi ${manVsWoman('DL')}, Rajasthan ${manVsWoman('RJ')}, Haryana ${manVsWoman('HR')}, Punjab ${manVsWoman('PB')}, and Uttar Pradesh ${manVsWoman('UP')}. The Uttar Pradesh rate is for flats up to ₹1 crore. Gujarat has no registration fee if all buyers are women. Tamil Nadu cuts the registration fee if all buyers are women and the value is ₹10 lakh or less. We found no lower rate for women in Karnataka, Telangana, West Bengal or Andhra Pradesh.`,
  },
  {
    q: 'Which state has the highest stamp duty?',
    a: `Of the ${STATE_COUNT} states here, Tamil Nadu is the highest for a ₹1 crore flat. A resale flat there costs ${highest} in stamp duty and registration. This is not a ranking of all India. The sources we read put Madhya Pradesh higher, but they do not agree on the figure. We also do not cover every state.`,
  },
  {
    q: 'Which state has the lowest stamp duty?',
    a: `Of the ${STATE_COUNT} states here, Gujarat is the lowest for a ₹1 crore flat. The total is ${lowest} if all buyers are women, and ${figures('GJ', 'man').total} for other buyers.`,
  },
  {
    q: 'What is the stamp duty in Karnataka for a flat above ₹45 lakh?',
    a: `Stamp duty is ${figures('KA', 'man').duty}. With cess, surcharge and the 2% registration fee, the total is ${figures('KA', 'man').total} in cities. New flats from a builder pay less: ${figures('KA', 'man', 'new', 20_00_000).duty} stamp duty up to ₹20 lakh, and ${figures('KA', 'man', 'new', 45_00_000).duty} from there up to ₹45 lakh.`,
  },
  {
    q: 'Is stamp duty included in a home loan?',
    a: "Usually no. RBI rules say banks must not count these charges in the home's cost when setting the loan limit. Homes costing up to ₹10 lakh are an exception. Plan to pay stamp duty and registration from your own money, on top of the down payment.",
  },
]

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
}

export default function StampDutyPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <div className="container-forum py-8 max-w-4xl">
        <Breadcrumbs items={[{ label: 'Tools', href: '/tools' }, { label: 'Stamp Duty Calculator' }]} />

        <div className="mt-6 mb-8">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="h-6 w-6 shrink-0 text-saffron-500" />
            <h1 className="font-heading text-3xl font-bold text-navy-500">Stamp Duty Calculator India</h1>
          </div>
          <p className="text-neutral-600">
            Work out stamp duty and registration charges for a flat in {STATE_COUNT} states. See the full cost before you buy.
          </p>
        </div>

        <StampDutyCalculator />

        <div className="mt-10 space-y-6 prose prose-sm max-w-none text-neutral-700">
          <h2 className="font-heading font-bold text-xl text-navy-500">What is stamp duty on property?</h2>
          <p>
            Stamp duty is a state tax you pay when you buy a property. You pay it before or at the time of registration at the sub-registrar&apos;s office. Registration charges are a separate fee.
          </p>

          <h2 className="font-heading font-bold text-xl text-navy-500">Stamp duty rates in {STATE_COUNT} states</h2>
          <p>
            For a ₹1 crore flat, stamp duty and registration together run from {lowest} (Gujarat, all buyers women) to {highest} (Tamil Nadu, resale flat). In Mumbai a man pays {figures('MH', 'man').total}. In Karnataka cities the total is {figures('KA', 'man').total}, and in Telangana it is {figures('TS', 'man').total}.
          </p>
          <p>
            These rates are estimates, checked on {CHECKED_ON}. Some come from government pages and some from news or property sites. The calculator links to the sources for each state. We could not confirm the rate for Madhya Pradesh, so we do not show one.
          </p>

          <h2 className="font-heading font-bold text-xl text-navy-500">Can stamp duty be paid online?</h2>
          <p>
            Many states let you pay online. Check your state registration department&apos;s website, or ask the sub-registrar&apos;s office.
          </p>

          <h2 className="font-heading font-bold text-xl text-navy-500">Is stamp duty tax-deductible?</h2>
          <p>
            Yes, but only under the old tax regime. You can claim stamp duty and registration charges for a home in the year you pay them. The limit is ₹1.5 lakh a year, shared with other eligible items. This was Section 80C. From tax year 2026-27 it is Section 123.
          </p>

          <h2 className="font-heading font-bold text-xl text-navy-500">Frequently Asked Questions</h2>
          {FAQS.map(({ q, a }) => (
            <div key={q} className="rounded-xl border border-neutral-100 bg-neutral-50 p-5">
              <h3 className="font-semibold text-navy-500 mb-2">{q}</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">{a}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

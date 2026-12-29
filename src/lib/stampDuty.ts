// Stamp duty and registration rates, shared by the calculator (browser) and the
// tool pages (server). Keep this file free of React and of 'use client'.
//
// Each state is one block. Change CHECKED_ON only after re-checking the rates.

export const CHECKED_ON = '29 Dec 2026'

export type Buyer = 'man' | 'woman' | 'joint'

const ALL = Infinity

/** `upTo` is inclusive, in whole rupees. The matching rate applies to the whole value. */
interface RateSlab { upTo: number; rate: number }
interface DutySlab { upTo: number; rate: number | Record<Buyer, number> }

interface Extra {
  label: string
  of: 'value' | 'duty'
  slabs: RateSlab[]
}

type Registration =
  | {
      kind: 'percent'
      rate: number
      max?: number
      plus?: number
      womanRate?: { rate: number; upTo: number }
    }
  | { kind: 'slabs'; slabs: { upTo: number; fee: number }[] }

export interface Source { label: string; url: string; official: boolean }

interface Choice { id: string; label: string; duty: DutySlab[] }

type StateRule = {
  name: string
  notes: string[]
  /** A limit on the figure itself. Shown right next to the result. */
  resultNote?: string
  sources: Source[]
} & (
  | { status: 'ok'; choiceLabel?: string; choices: Choice[]; extras: Extra[]; registration: Registration }
  | { status: 'unconfirmed'; portal: string }
)

export type StateKey =
  | 'MH' | 'KA' | 'DL' | 'UP' | 'TS' | 'TN' | 'GJ' | 'RJ' | 'HR' | 'WB' | 'MP' | 'AP' | 'PB'

export const STATE_RULES: Record<StateKey, StateRule> = {
  MH: {
    name: 'Maharashtra',
    status: 'ok',
    choiceLabel: 'Where is the flat?',
    choices: [
      { id: 'mumbai', label: 'Mumbai', duty: [{ upTo: ALL, rate: { man: 6, woman: 5, joint: 6 } }] },
      { id: 'pune', label: 'Pune, Thane or Nagpur', duty: [{ upTo: ALL, rate: { man: 7, woman: 6, joint: 7 } }] },
    ],
    extras: [],
    registration: { kind: 'percent', rate: 1, max: 30_000 },
    notes: [
      'The Mumbai rate already includes the 1% metro cess.',
      "The lower rate is for a flat bought in a woman's name alone.",
      'Other towns and villages can have different rates. Check with the sub-registrar.',
    ],
    sources: [
      { label: 'Maharashtra Stamp Act schedule (base duty)', url: 'https://grievanceigr.maharashtra.gov.in/pdf/The_Maharashtra_Act_Schedule_1_and_2.pdf', official: true },
      { label: 'Square Yards (city rates, registration)', url: 'https://www.squareyards.com/blog/stamp-duty-and-registration-charges-in-maharashtra', official: false },
    ],
  },
  KA: {
    name: 'Karnataka',
    status: 'ok',
    choiceLabel: 'New or resale flat?',
    choices: [
      { id: 'resale', label: 'Resale flat', duty: [{ upTo: ALL, rate: 5 }] },
      {
        id: 'new',
        label: 'New flat from builder',
        duty: [
          { upTo: 20_00_000, rate: 2 },
          { upTo: 45_00_000, rate: 3 },
          { upTo: ALL, rate: 5 },
        ],
      },
    ],
    extras: [
      { label: 'Cess', of: 'duty', slabs: [{ upTo: ALL, rate: 10 }] },
      { label: 'Surcharge', of: 'duty', slabs: [{ upTo: ALL, rate: 2 }] },
    ],
    registration: { kind: 'percent', rate: 2 },
    notes: [
      'New flats up to ₹45 lakh pay a lower stamp duty: 2% up to ₹20 lakh, then 3%.',
      'We use 5% for every resale flat. Buying a resale flat for ₹45 lakh or less? Confirm the rate with the sub-registrar.',
      'The surcharge shown is for cities. It is slightly higher in village areas.',
    ],
    sources: [
      { label: 'Deccan Herald (registration fee now 2%)', url: 'https://www.deccanherald.com/amp/story/india%2Fkarnataka%2Fproperty-deals-to-cost-more-registration-fee-hiked-to-2-2-3704857', official: false },
      { label: 'Homesok (slabs, cess and surcharge)', url: 'https://homesok.in/blog/stamp-duty-registration-charges-bangalore', official: false },
    ],
  },
  DL: {
    name: 'Delhi',
    status: 'ok',
    choices: [
      {
        id: 'mcd',
        label: 'MCD areas',
        duty: [
          { upTo: 25_00_000, rate: { man: 6, woman: 4, joint: 5 } },
          { upTo: ALL, rate: { man: 7, woman: 5, joint: 6 } },
        ],
      },
    ],
    extras: [],
    registration: { kind: 'percent', rate: 1, plus: 100 },
    notes: [
      'These rates are for MCD areas. NDMC and Cantonment areas can differ.',
      'Above ₹25 lakh we add 1%. ThePrint reported this rise in July 2023. The Revenue Department page still lists 6% for men and 4% for women.',
      'The joint rate is for a man and a woman with equal shares.',
    ],
    sources: [
      { label: 'Delhi Revenue Department (6% and 4% rates)', url: 'https://revenue.delhi.gov.in/revenue/property-registration', official: true },
      { label: 'ThePrint (extra 1% above ₹25 lakh)', url: 'https://theprint.in/india/1-pc-hike-in-transfer-duty-on-transfer-of-immovable-properties-in-delhi/1666929/', official: false },
    ],
  },
  UP: {
    name: 'Uttar Pradesh',
    status: 'ok',
    choices: [
      {
        id: 'city',
        label: 'Cities and development areas',
        duty: [
          { upTo: 1_00_00_000, rate: { man: 7, woman: 6, joint: 7 } },
          { upTo: ALL, rate: 7 },
        ],
      },
    ],
    extras: [],
    registration: { kind: 'percent', rate: 1 },
    notes: [
      'Women pay 1% less up to ₹1 crore. Above that we show the full 7%. Ask the sub-registrar if any discount still applies.',
      "Joint buyers: we show the full 7%. You may save on the woman's share if the deed states her share.",
      'These rates are for cities and development authority areas.',
    ],
    sources: [
      { label: 'UP Stamp Department order (women, up to ₹1 crore)', url: 'https://igrsup.gov.in/prernadoc/StampExamptionGO/Women%20Stamp%20Exemption%20GO.pdf', official: true },
      { label: 'RealCostIQ (7% rate)', url: 'https://realcostiq.com/in/uttar-pradesh-stamp-duty-calculator/', official: false },
    ],
  },
  TS: {
    name: 'Telangana',
    status: 'ok',
    choices: [{ id: 'all', label: 'All areas', duty: [{ upTo: ALL, rate: 5.5 }] }],
    extras: [{ label: 'Transfer duty', of: 'value', slabs: [{ upTo: ALL, rate: 1.5 }] }],
    registration: { kind: 'percent', rate: 0.5 },
    notes: [
      'The rate is the same for men, women and joint buyers.',
      'In gram panchayat areas the split is different, but the total is the same 7.5%.',
      'A small mutation fee is extra.',
    ],
    sources: [
      { label: 'Telangana Registration Department (rates)', url: 'https://registration.telangana.gov.in/readyReckoner.htm', official: true },
      { label: 'Telangana government training slides, Feb 2026', url: 'https://mcrhrdi.gov.in/2026/group1/week4/Rajiv%20Gandhi%20Hanumanthu,%20IAS%20MCRHRDI%20-%20R&S%2012.02.2026.pdf', official: true },
    ],
  },
  TN: {
    name: 'Tamil Nadu',
    status: 'ok',
    choiceLabel: 'New or resale flat?',
    choices: [
      { id: 'resale', label: 'Resale flat', duty: [{ upTo: ALL, rate: 7 }] },
      {
        id: 'new',
        label: 'New flat from builder',
        duty: [
          { upTo: 49_99_999, rate: 4 }, // "below 50 lakh"
          { upTo: 3_00_00_000, rate: 5 },
          { upTo: ALL, rate: 7 },
        ],
      },
    ],
    extras: [],
    registration: { kind: 'percent', rate: 2, womanRate: { rate: 1, upTo: 10_00_000 } },
    notes: [
      'New flats from a builder pay less stamp duty: 4% below ₹50 lakh, 5% up to ₹3 crore, then 7%.',
      'Registration is 1% instead of 2% if all buyers are women and the value is ₹10 lakh or less.',
      'Stamp duty is the same for men and women.',
    ],
    sources: [
      { label: 'Proquiro (stamp duty and registration)', url: 'https://proquiro.com/blog/stamp-duty-registration-charges-tamil-nadu', official: false },
      { label: 'DT Next (registration fee for women)', url: 'https://www.dtnext.in/news/tamilnadu/tn-govt-introduces-1-registration-fee-concession-for-women-to-boost-property-ownership-828336', official: false },
    ],
  },
  GJ: {
    name: 'Gujarat',
    status: 'ok',
    choices: [{ id: 'all', label: 'All areas', duty: [{ upTo: ALL, rate: 4.9 }] }],
    extras: [],
    registration: { kind: 'percent', rate: 1, womanRate: { rate: 0, upTo: ALL } },
    notes: [
      'The 4.9% stamp duty already includes the surcharge.',
      'There is no registration fee if all buyers are women. A man and a woman buying together pay the 1% fee.',
    ],
    sources: [
      { label: 'Bhatt & Joshi Associates, law firm', url: 'https://bhattandjoshiassociates.com/property-sale-deed-registration-in-gujarat-stamp-duty-jantri-documents-and-the-subregistrar-process/', official: false },
      { label: 'Square Yards', url: 'https://www.squareyards.com/blog/stamp-duty-and-registration-charges-gujrat', official: false },
    ],
  },
  RJ: {
    name: 'Rajasthan',
    status: 'ok',
    choices: [{ id: 'all', label: 'All areas', duty: [{ upTo: ALL, rate: { man: 6, woman: 5, joint: 6 } }] }],
    extras: [{ label: 'Surcharge', of: 'duty', slabs: [{ upTo: 10_00_000, rate: 30 }, { upTo: ALL, rate: 33 }] }],
    registration: { kind: 'percent', rate: 1 },
    notes: [
      'Women pay 1% less stamp duty.',
      'The surcharge is charged on the stamp duty, not on the flat value. It went up in 2026 for flats above ₹10 lakh.',
    ],
    sources: [
      { label: 'CAG audit report (duty and registration)', url: 'https://cag.gov.in/uploads/download_audit_report/2025/8-Chapter-IV-068b80b83bf88e3.72592071.pdf', official: true },
      { label: 'PRS India, copy of Rajasthan Act 3 of 2026 (surcharge)', url: 'https://prsindia.org/files/bills_acts/acts_states/rajasthan/2026/Act3of2026RJ.pdf', official: false },
      { label: 'HomeFirst (women and joint rates)', url: 'https://homefirstindia.com/blog/article/stamp-duty-registration-charges-rajasthan/', official: false },
    ],
  },
  HR: {
    name: 'Haryana',
    status: 'ok',
    choices: [{ id: 'urban', label: 'Municipal areas', duty: [{ upTo: ALL, rate: { man: 7, woman: 5, joint: 6 } }] }],
    extras: [],
    registration: {
      kind: 'slabs',
      slabs: [
        { upTo: 50_000, fee: 100 },
        { upTo: 1_00_000, fee: 500 },
        { upTo: 5_00_000, fee: 1_000 },
        { upTo: 10_00_000, fee: 5_000 },
        { upTo: 20_00_000, fee: 10_000 },
        { upTo: 25_00_000, fee: 12_500 },
        { upTo: 30_00_000, fee: 15_000 },
        { upTo: 40_00_000, fee: 20_000 },
        { upTo: 50_00_000, fee: 25_000 },
        { upTo: 60_00_000, fee: 30_000 },
        { upTo: 70_00_000, fee: 35_000 },
        { upTo: 80_00_000, fee: 40_000 },
        { upTo: 90_00_000, fee: 45_000 },
        { upTo: ALL, fee: 50_000 },
      ],
    },
    resultNote: 'This result is only for flats inside municipal limits. Outside them, stamp duty is usually lower. Check with the sub-registrar.',
    notes: [
      'Women pay 2% less stamp duty. The joint rate is for a man and a woman buying together.',
      'Registration is a fixed fee that depends on the value. The most you pay is ₹50,000.',
    ],
    sources: [
      { label: 'CAG audit report (stamp duty)', url: 'https://www.cag.gov.in/uploads/download_audit_report/2019/Chapter_4_Stamp_Duty_of_Report_No_4_of_2019_Revenue_Sector_Government_of_Haryana.pdf', official: true },
      { label: 'CAG audit report (registration fee)', url: 'https://cag.gov.in/uploads/download_audit_report/2019/8%20CHAPTER_IV-060509af8007592.84799775.pdf', official: true },
      { label: 'Housing.com (joint rate)', url: 'https://housing.com/news/haryana-stamp-duty-and-registration-charges', official: false },
    ],
  },
  WB: {
    name: 'West Bengal',
    status: 'ok',
    choiceLabel: 'Where is the flat?',
    choices: [
      { id: 'city', label: 'City or municipality', duty: [{ upTo: 1_00_00_000, rate: 6 }, { upTo: ALL, rate: 7 }] },
      { id: 'panchayat', label: 'Panchayat area', duty: [{ upTo: 1_00_00_000, rate: 5 }, { upTo: ALL, rate: 6 }] },
    ],
    extras: [],
    registration: { kind: 'percent', rate: 1 },
    notes: [
      'Above ₹1 crore the higher rate applies to the whole value.',
      'We found no lower rate for women.',
      'A bill passed in December 2026 may widen the areas that pay the city rate. Check before you register.',
    ],
    sources: [
      { label: 'West Bengal investor portal (stamp duty)', url: 'https://silpasathi.wb.gov.in/read-bytea-file-all/aWQ%3D/MTUw/NDQ%3D/ZW9kYl9zdGF0aWNfcGFnZV9wZGZfbWFuYWdl/cGRmX2NvbnRlbnQ%3D/RHV0aWVzLUxldmllcy0zLnBkZg%3D%3D', official: true },
      { label: 'PRS India, copy of Finance Bill 2018 (₹1 crore limit)', url: 'https://prsindia.org/files/bills_acts/bills_states/west-bengal/2018/Bill%203%20of%202018%20WB.pdf', official: false },
      { label: 'Godrej Properties (registration)', url: 'https://www.godrejproperties.com/blog/stamp-duty-and-registration-charges-in-west-bengal', official: false },
    ],
  },
  MP: {
    name: 'Madhya Pradesh',
    status: 'unconfirmed',
    portal: 'https://www.mpigr.gov.in',
    notes: ['The sources we checked do not agree on the rate, so we do not show a figure.'],
    sources: [],
  },
  AP: {
    name: 'Andhra Pradesh',
    status: 'ok',
    choices: [{ id: 'all', label: 'All areas', duty: [{ upTo: ALL, rate: 5 }] }],
    extras: [{ label: 'Transfer duty', of: 'value', slabs: [{ upTo: ALL, rate: 1.5 }] }],
    registration: { kind: 'percent', rate: 1 },
    notes: ['The rate is the same for men, women and joint buyers.'],
    sources: [
      { label: 'CAG audit report (all three rates)', url: 'https://cag.gov.in/uploads/download_audit_report/2025/6.-CHAPTER-III--REGISTRATION-&amp-STAMP-069aacbd5d75e37.44017738.pdf', official: true },
      { label: 'Godrej Properties (2026 rates)', url: 'https://www.godrejproperties.com/blog/stamp-duty-registration-charges-andhra-pradesh-2026', official: false },
    ],
  },
  PB: {
    name: 'Punjab',
    status: 'ok',
    choices: [{ id: 'all', label: 'All areas', duty: [{ upTo: ALL, rate: { man: 7, woman: 5, joint: 6 } }] }],
    extras: [{ label: 'Special infrastructure fee', of: 'value', slabs: [{ upTo: ALL, rate: 0.25 }] }],
    registration: { kind: 'percent', rate: 1, max: 2_00_000 },
    notes: [
      'The stamp duty shown includes two 1% charges: social infrastructure cess and infrastructure development fee.',
      'Women pay 2% less. The joint rate is for a man and a woman buying together.',
    ],
    sources: [
      { label: 'CAG audit report (duty, cess and registration)', url: 'https://cag.gov.in/uploads/download_audit_report/2024/06-Chapter-3-069b80c25a197a0.18280331.pdf', official: true },
      { label: 'Godrej Capital (joint rate)', url: 'https://www.godrejcapital.com/media-blog/knowledge-centre/stamp-duty-and-registration-charges-in-punjab', official: false },
    ],
  },
}

/** States with a confirmed rate. */
export const STATE_COUNT = Object.values(STATE_RULES).filter(s => s.status === 'ok').length

export interface Line { label: string; detail: string; amount: number }

export type StampDutyResult =
  | { status: 'ok'; lines: Line[]; total: number; percent: number }
  | { status: 'unconfirmed'; portal: string }
  | { status: 'invalid' }

export const formatRupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

/** 7.6 -> "7.6%", 8.001 -> "8%" */
export const formatPercent = (n: number) => `${Number(n.toFixed(2))}%`

/** Percent of an amount, rounded to a rupee. Works in 1/100ths of a percent to avoid float drift. */
const percentOf = (amount: number, rate: number) => Math.round((amount * Math.round(rate * 100)) / 10_000)

const slabFor = <T extends { upTo: number }>(slabs: T[], value: number): T =>
  slabs.find(s => value <= s.upTo) ?? slabs[slabs.length - 1]

function registrationLine(reg: Registration, buyer: Buyer, value: number): Line {
  const label = 'Registration charges'
  if (reg.kind === 'slabs') {
    return { label, detail: 'Fixed fee based on value', amount: slabFor(reg.slabs, value).fee }
  }
  const special = buyer === 'woman' && reg.womanRate && value <= reg.womanRate.upTo ? reg.womanRate : null
  const rate = special ? special.rate : reg.rate
  if (rate === 0) return { label, detail: 'No fee when all buyers are women', amount: 0 }

  let detail = `${rate}% of property value`
  if (reg.plus) detail += ` + ${formatRupees(reg.plus)}`
  if (reg.max) detail += ` (maximum ${formatRupees(reg.max)})`
  return { label, detail, amount: Math.min(percentOf(value, rate), reg.max ?? ALL) + (reg.plus ?? 0) }
}

/** Every line is rounded to a rupee first, so the lines always add up to the total. */
export function calculate({ state, buyer, value, choice }: {
  state: StateKey
  buyer: Buyer
  value: number
  choice?: string
}): StampDutyResult {
  const rule = STATE_RULES[state]
  if (rule.status === 'unconfirmed') return { status: 'unconfirmed', portal: rule.portal }
  if (!Number.isFinite(value) || value <= 0) return { status: 'invalid' }

  const picked = rule.choices.find(c => c.id === choice) ?? rule.choices[0]
  const slabRate = slabFor(picked.duty, value).rate
  const dutyRate = typeof slabRate === 'number' ? slabRate : slabRate[buyer]
  const duty = percentOf(value, dutyRate)

  const lines: Line[] = [
    { label: 'Stamp duty', detail: `${dutyRate}% of property value`, amount: duty },
    ...rule.extras.map(extra => {
      const { rate } = slabFor(extra.slabs, value)
      const onDuty = extra.of === 'duty'
      return {
        label: extra.label,
        detail: `${rate}% of ${onDuty ? 'stamp duty' : 'property value'}`,
        amount: percentOf(onDuty ? duty : value, rate),
      }
    }),
    registrationLine(rule.registration, buyer, value),
  ]
  const total = lines.reduce((sum, l) => sum + l.amount, 0)
  return { status: 'ok', lines, total, percent: (total / value) * 100 }
}

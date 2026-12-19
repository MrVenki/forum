import type { Metadata } from 'next'
import Link from 'next/link'
import { EligibilityCalculator } from '@/components/tools/EligibilityCalculator'
import { Breadcrumbs } from '@/components/layout/Breadcrumbs'
import { TrendingUp } from 'lucide-react'
import { SITE_CONFIG } from '@/lib/constants/config'
import { loanFromEmi, inLakhs, salaryLabel } from '@/lib/loanMath'
import { safeJsonLd } from '@/lib/utils/jsonLd'

// Assumptions behind every figure on this page (they match the calculator's defaults)
const FOIR = 0.5
const RATE = 8.75
const SALARIES = [20000, 25000, 30000, 35000, 40000, 45000, 50000, 60000, 70000, 75000, 80000, 90000, 100000, 150000, 200000]

const loanFor = (salary: number, years: number, existingEmi = 0) =>
  loanFromEmi(Math.max(0, salary * FOIR - existingEmi), RATE, years * 12)

const rows = SALARIES.map(salary => ({
  salary,
  maxEmi: salary * FOIR,
  loan20: loanFor(salary, 20),
  loan30: loanFor(salary, 30),
}))

const oneLakh20 = loanFor(100000, 20)
const carLoanCut = loanFor(80000, 20) - loanFor(80000, 20, 20000)

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How much home loan can I get on my salary?',
    a: `Banks let all your EMIs together take up to about 40–50% of gross monthly income (FOIR). At 50% FOIR, ${RATE}% interest and no other EMIs, every ₹10,000 of monthly salary supports roughly ${inLakhs(loanFor(10000, 20))} over 20 years or ${inLakhs(loanFor(10000, 30))} over 30 years. The salary table above gives the figure for common salaries.`,
  },
  {
    q: 'How much home loan can I get on a ₹1 lakh salary?',
    a: `With a ₹1 lakh gross monthly salary and no existing EMIs, the maximum EMI at 50% FOIR is ₹50,000. At ${RATE}% for 20 years that supports a loan of about ${inLakhs(oneLakh20)}; over 30 years, about ${inLakhs(loanFor(100000, 30))}. Banks with a 40–45% FOIR limit will offer less.`,
  },
  {
    q: 'What is FOIR in home loan eligibility?',
    a: 'FOIR (Fixed Obligation to Income Ratio) is the share of gross monthly income that can go to all EMIs combined, existing loans included. Most Indian banks cap it at 40–50%. Example: on ₹80,000 income with ₹15,000 of existing EMIs, a 50% FOIR leaves ₹40,000 − ₹15,000 = ₹25,000 a month for the home loan EMI.',
  },
  {
    q: 'Does an existing car loan or personal loan reduce home loan eligibility?',
    a: `Yes. Every existing EMI comes out of the same FOIR limit. On ₹80,000 income, a ₹20,000 car loan EMI halves the room for a home loan EMI (₹40,000 to ₹20,000), which cuts the eligible loan by about ${inLakhs(carLoanCut)} at ${RATE}% over 20 years. Closing small loans before applying raises eligibility.`,
  },
  {
    q: 'Does a co-applicant increase home loan eligibility?',
    a: `Yes. Banks add the incomes of co-applicants (usually a spouse or parent) and apply FOIR to the total. Two earners at ₹60,000 and ₹40,000 are assessed like a single ₹1 lakh income: about ${inLakhs(oneLakh20)} over 20 years if neither has other EMIs.`,
  },
  {
    q: 'Is there a minimum salary for a home loan?',
    a: 'There is no single RBI-mandated minimum; each bank sets its own income floor and it varies by city and product. In practice the deciding test is whether the EMI fits inside the FOIR limit, along with your credit score and job stability. Check the specific lender’s criteria before applying.',
  },
  {
    q: 'What CIBIL score is needed for a home loan in India?',
    a: 'Most lenders look for a score of at least 650–700 to approve a home loan, and the lowest advertised rates usually go to scores of 750 and above. A lower score can mean rejection, a smaller loan or a higher rate.',
  },
  {
    q: 'How do I increase my home loan eligibility?',
    a: 'Close or prepay existing loans, add an earning co-applicant, choose a longer tenure (a 30-year loan has a lower EMI than a 20-year loan of the same size), keep your credit score above 750, and declare all regular income such as rent.',
  },
]

const year = new Date().getFullYear()

export const metadata: Metadata = {
  title: `Home Loan Eligibility Calculator by Salary (${year})`,
  description: `How much home loan can you get on your salary? Salary-wise table from ₹20,000 to ₹2 lakh a month, plus a calculator comparing SBI, HDFC, ICICI, Axis and more on FOIR rules.`,
  alternates: { canonical: `${SITE_CONFIG.url}/tools/home-loan-eligibility` },
  openGraph: {
    title: 'Home Loan Eligibility Calculator — How Much Loan Can I Get on My Salary?',
    description: 'Salary-wise home loan eligibility table and an instant calculator for SBI, HDFC, ICICI, Axis Bank and more, based on FOIR norms.',
    url: `${SITE_CONFIG.url}/tools/home-loan-eligibility`,
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
}

export default function EligibilityPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <div className="container-forum py-8 max-w-4xl">
        <Breadcrumbs items={[{ label: 'Tools', href: '/tools' }, { label: 'Home Loan Eligibility' }]} />

        <div className="mt-6 mb-8">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="h-6 w-6 text-saffron-500" />
            <h1 className="font-heading text-3xl font-bold text-navy-500">Home Loan Eligibility Calculator</h1>
          </div>
          <p className="text-neutral-600">
            Find out how much home loan you can get on your salary — based on your income, existing EMIs and each bank&apos;s FOIR rules. Compare SBI, HDFC, ICICI, Axis and more, or jump to the{' '}
            <a href="#by-salary" className="text-saffron-600 underline">salary-wise eligibility table</a>.
          </p>
        </div>

        <EligibilityCalculator />

        <div className="mt-10 space-y-6 prose prose-sm max-w-none text-neutral-700">
          <h2 id="by-salary" className="font-heading font-bold text-xl text-navy-500 scroll-mt-24">
            How much home loan can I get on my salary?
          </h2>
          <p>
            Estimated maximum home loan by gross monthly salary, assuming no other EMIs, a 50% FOIR limit and {RATE}% interest. Your actual offer depends on the bank, your credit score, age and the property&apos;s value (banks usually lend up to 75–90% of it).
          </p>
          <div className="not-prose overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-navy-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Monthly salary</th>
                  <th className="px-4 py-3 font-semibold">Max EMI (50%)</th>
                  <th className="px-4 py-3 font-semibold">Loan · 20 years</th>
                  <th className="px-4 py-3 font-semibold">Loan · 30 years</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.salary} className="border-t border-neutral-100">
                    <td className="px-4 py-2.5 font-medium text-navy-500">{salaryLabel(r.salary)}</td>
                    <td className="px-4 py-2.5">₹{r.maxEmi.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-2.5">{inLakhs(r.loan20)}</td>
                    <td className="px-4 py-2.5">{inLakhs(r.loan30)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-neutral-500">
            Figures are calculated with the standard EMI formula and rounded. If you already pay EMIs, subtract them from the maximum EMI first, or use the calculator above.
          </p>

          <h2 className="font-heading font-bold text-xl text-navy-500">How is home loan eligibility calculated?</h2>
          <p>
            Indian banks use FOIR (Fixed Obligation to Income Ratio) to decide how much of your monthly income can go toward EMIs. Most cap it at 40–50% of gross monthly income across all loans. The formula is:
          </p>
          <p className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 font-mono text-sm">
            Max Home Loan EMI = (Gross Monthly Income × FOIR%) − Existing EMIs
          </p>
          <p>
            The eligible loan amount is the loan whose EMI equals that maximum, for your tenure and interest rate. Banks then check it against the property value (loan-to-value limit) and lend the lower of the two. To see the EMI for a loan you already have in mind, use the{' '}
            <Link href="/tools/emi-calculator" className="text-saffron-600 underline">EMI calculator</Link>.
          </p>

          <h2 className="font-heading font-bold text-xl text-navy-500">How to increase your home loan eligibility</h2>
          <ul className="space-y-2">
            <li><strong>Close existing loans:</strong> paying off a car or personal loan before applying frees up FOIR room.</li>
            <li><strong>Add a co-applicant:</strong> a working spouse or parent&apos;s income is added to yours before FOIR is applied.</li>
            <li><strong>Improve your CIBIL score:</strong> 750+ gets better rates; pay every EMI and card bill on time for 6+ months.</li>
            <li><strong>Choose a longer tenure:</strong> a 30-year loan has a lower EMI than a 20-year loan, so the same EMI supports a larger loan.</li>
            <li><strong>Show all income:</strong> regular rental or interest income counts toward gross income at many banks.</li>
          </ul>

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

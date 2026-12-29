'use client'

import { useState } from 'react'
import { FileText, Info } from 'lucide-react'
import {
  CHECKED_ON, STATE_RULES, calculate, formatRupees,
  type Buyer, type StateKey,
} from '@/lib/stampDuty'

const SLIDER_MIN = 5_00_000
const SLIDER_MAX = 5_00_00_000
const SLIDER_STEP = 1_00_000
const MAX_DIGITS = 10

const BUYERS: { id: Buyer; label: string }[] = [
  { id: 'man', label: 'Man' },
  { id: 'woman', label: 'Woman' },
  { id: 'joint', label: 'Joint' },
]

/** Short form for the label: ₹50 L, ₹7.5 Cr */
function formatShort(n: number) {
  if (n >= 1_00_00_000) return `₹${Number((n / 1_00_00_000).toFixed(2))} Cr`
  if (n >= 1_00_000) return `₹${Number((n / 1_00_000).toFixed(2))} L`
  return formatRupees(n)
}

/** Drops commas and signs. Keeps paise as typed, so "7500000.50" cannot turn into 75 crore. */
function cleanAmount(text: string) {
  const [whole, ...rest] = text.replace(/[^\d.]/g, '').split('.')
  const paise = rest.length > 0 ? `.${rest.join('').slice(0, 2)}` : ''
  return whole.slice(0, MAX_DIGITS) + paise
}

function ChoiceButtons<T extends string>({ label, options, value, onChange, className }: {
  label: string
  options: { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
  className: string
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="block text-xs font-medium text-neutral-600 mb-1.5">{label}</p>
      <div className={`grid gap-2 ${className}`}>
        {options.map(o => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`min-h-11 rounded-lg border px-2 py-2 text-sm font-medium transition-colors ${
              value === o.id
                ? 'border-saffron-500 bg-saffron-50 text-saffron-700'
                : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function AmountField({ text, value, onChange }: {
  text: string
  value: number
  onChange: (text: string) => void
}) {
  return (
    <div>
      <div className="flex justify-between items-baseline mb-1.5">
        <label htmlFor="stamp-value" className="text-xs font-medium text-neutral-600">Property value (₹)</label>
        <span className="text-sm font-bold text-navy-500">{value > 0 ? formatShort(value) : ''}</span>
      </div>
      <input
        id="stamp-value"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={e => onChange(cleanAmount(e.target.value))}
        aria-describedby="stamp-value-hint"
        className="w-full min-h-11 rounded-lg border border-neutral-200 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-saffron-400 bg-white"
      />
      <input
        type="range"
        aria-label="Property value slider"
        aria-valuetext={value > 0 ? formatShort(value) : 'No amount'}
        min={SLIDER_MIN} max={SLIDER_MAX} step={SLIDER_STEP}
        value={Math.min(Math.max(value, SLIDER_MIN), SLIDER_MAX)}
        onChange={e => onChange(e.target.value)}
        className="block w-full h-11 cursor-pointer accent-saffron-500"
      />
      <p id="stamp-value-hint" className="text-xs text-neutral-500">
        Use the sale price or the government value, whichever is higher.
      </p>
    </div>
  )
}

export function StampDutyCalculator() {
  const [stateKey, setStateKey] = useState<StateKey>('MH')
  const [choice, setChoice] = useState('')
  const [buyer, setBuyer] = useState<Buyer>('man')
  // Kept as text so the field can be empty while the user is typing.
  const [valueText, setValueText] = useState('5000000')

  const value = Math.floor(Number(valueText) || 0) // whole rupees
  const state = STATE_RULES[stateKey]
  const choices = state.status === 'ok' ? state.choices : []
  const activeChoice = choices.find(c => c.id === choice) ?? choices[0]

  const input = { state: stateKey, value, choice: activeChoice?.id }
  const result = calculate({ ...input, buyer })
  const forMan = calculate({ ...input, buyer: 'man' })
  const womanSaving =
    buyer === 'woman' && result.status === 'ok' && forMan.status === 'ok' ? forMan.total - result.total : 0

  return (
    <div className="card-base p-4 sm:p-6">
      <div className="flex items-center gap-2 mb-6">
        <FileText className="h-5 w-5 shrink-0 text-saffron-500" />
        <h2 className="font-heading font-bold text-xl text-navy-500">Stamp Duty &amp; Registration Calculator</h2>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Inputs */}
        <div className="min-w-0 space-y-5">
          <div>
            <label htmlFor="stamp-state" className="block text-xs font-medium text-neutral-600 mb-1.5">State</label>
            <select
              id="stamp-state"
              value={stateKey}
              onChange={e => {
                setStateKey(e.target.value as StateKey)
                setChoice('')
              }}
              className="w-full min-h-11 rounded-lg border border-neutral-200 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-saffron-400 bg-white"
            >
              {Object.entries(STATE_RULES).map(([k, v]) => (
                <option key={k} value={k}>{v.name}</option>
              ))}
            </select>
          </div>

          {state.status === 'ok' && choices.length > 1 && (
            <ChoiceButtons
              label={state.choiceLabel ?? 'Type'}
              options={choices}
              value={activeChoice.id}
              onChange={setChoice}
              className="grid-cols-2"
            />
          )}

          <div>
            <ChoiceButtons label="Buyer" options={BUYERS} value={buyer} onChange={setBuyer} className="grid-cols-3" />
            {womanSaving > 0 && (
              <p className="mt-1.5 text-xs text-emerald-700 font-medium">
                {formatRupees(womanSaving)} less than for a man
              </p>
            )}
            {buyer === 'joint' && (
              <p className="mt-1.5 text-xs text-neutral-500">Joint means a man and a woman buying together.</p>
            )}
          </div>

          <AmountField text={valueText} value={value} onChange={setValueText} />

          {/* State notes */}
          <div className="rounded-xl bg-blue-50 border border-blue-100 p-4">
            <div className="flex items-start gap-2">
              <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-blue-700 mb-1.5">{state.name}: good to know</p>
                <ul className="space-y-1">
                  {state.notes.map(n => (
                    <li key={n} className="text-xs text-blue-700">{n}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="min-w-0 space-y-4">
          <div className="rounded-xl bg-navy-500 p-5 text-white text-center" aria-live="polite">
            {result.status === 'ok' && (
              <>
                <p className="text-sm text-white/70 mb-1">Total Government Charges</p>
                <p className="text-3xl sm:text-4xl font-bold">{formatRupees(result.total)}</p>
                <p className="text-xs text-white/70 mt-1">
                  {result.percent.toFixed(2)}% of property value · {state.name}
                </p>
              </>
            )}
            {result.status === 'invalid' && <p className="text-lg font-bold">Enter an amount</p>}
            {result.status === 'unconfirmed' && (
              <>
                <p className="text-lg font-bold">We could not confirm the current rate</p>
                <p className="text-sm text-white/80 mt-1">
                  Please check the {state.name} registration department website.
                </p>
                <a
                  href={result.portal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline"
                >
                  {new URL(result.portal).hostname.replace('www.', '')}
                </a>
              </>
            )}
          </div>

          {result.status === 'ok' && (
            <>
              {state.resultNote && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  {state.resultNote}
                </p>
              )}

              {/* Breakdown */}
              <div className="rounded-xl border border-neutral-200 overflow-hidden divide-y divide-neutral-100">
                {result.lines.map(line => (
                  <div key={line.label} className="flex justify-between items-center gap-3 px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-neutral-700">{line.label}</p>
                      <p className="text-xs text-neutral-500">{line.detail}</p>
                    </div>
                    <p className="font-bold text-navy-500">{formatRupees(line.amount)}</p>
                  </div>
                ))}
                <div className="flex justify-between items-center gap-3 px-4 py-3 bg-neutral-50">
                  <p className="text-sm font-bold text-neutral-800">Total Charges</p>
                  <p className="text-lg font-bold text-saffron-600">{formatRupees(result.total)}</p>
                </div>
              </div>

              {/* True cost */}
              <div className="rounded-xl border border-neutral-200 p-4">
                <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-3">True Cost of Purchase</p>
                <div className="space-y-2">
                  {[
                    { label: 'Property value', val: value },
                    { label: 'Stamp duty + registration', val: result.total },
                  ].map(row => (
                    <div key={row.label} className="flex justify-between gap-3 text-sm">
                      <span className="text-neutral-600">{row.label}</span>
                      <span className="font-medium text-neutral-800">{formatRupees(row.val)}</span>
                    </div>
                  ))}
                  <div className="border-t border-neutral-200 pt-2 flex justify-between gap-3 text-sm">
                    <span className="font-bold text-neutral-700">Total outgo</span>
                    <span className="font-bold text-saffron-600">{formatRupees(value + result.total)}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {state.status === 'ok' && (
            <div className="text-xs text-neutral-500">
              <p>
                This is an estimate. Checked on {CHECKED_ON}. Confirm with your sub-registrar before you pay.
              </p>
              <p className="mt-2 font-semibold text-neutral-600">Where the rates come from</p>
              <ul>
                {state.sources.map(s => (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 items-center gap-2 text-blue-700 underline"
                    >
                      <span>{s.label}</span>
                      {s.official && (
                        <span className="inline-block shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                          Official
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** Largest loan whose EMI fits within `emi`, at `annualRate`% for `tenureMonths`. */
export function loanFromEmi(emi: number, annualRate: number, tenureMonths: number): number {
  if (emi <= 0 || annualRate <= 0 || tenureMonths <= 0) return 0
  const r = annualRate / 12 / 100
  return (emi * (Math.pow(1 + r, tenureMonths) - 1)) / (r * Math.pow(1 + r, tenureMonths))
}

/** "₹56.6 lakh" / "₹1.13 crore" — for prose and tables, not inputs. */
export function inLakhs(amount: number): string {
  if (amount >= 1_00_00_000) return `₹${(amount / 1_00_00_000).toFixed(2)} crore`
  return `₹${(amount / 1_00_000).toFixed(1)} lakh`
}

/** Salary label: 25000 -> "₹25,000", 100000 -> "₹1 lakh". */
export function salaryLabel(amount: number): string {
  if (amount >= 1_00_000) return `₹${+(amount / 1_00_000).toFixed(2)} lakh`
  return `₹${amount.toLocaleString('en-IN')}`
}

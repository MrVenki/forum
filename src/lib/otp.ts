import { prisma } from '@/lib/prisma'
import { getEmailVerificationConfig } from '@/lib/features'

export type OtpResult = { ok: true } | { ok: false; error: string }

/**
 * Checks a 6-digit email code and marks it used when correct.
 *
 * Each guess first reserves one attempt with a single conditional UPDATE, so a burst of
 * parallel guesses cannot all read "0 attempts" and slip past the limit together.
 */
export async function consumeOtp(email: string, code: string): Promise<OtpResult> {
  const config = getEmailVerificationConfig()

  const otp = await prisma.emailOtp.findFirst({
    where: { email, used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
  if (!otp) return { ok: false, error: 'Code expired or not found. Request a new one.' }

  const reserved = await prisma.emailOtp.updateMany({
    where: { id: otp.id, used: false, attempts: { lt: config.maxVerifyAttempts } },
    data: { attempts: { increment: 1 } },
  })
  if (reserved.count === 0) {
    return { ok: false, error: 'Too many incorrect attempts. Request a new code.' }
  }

  if (otp.code !== code) {
    const remaining = Math.max(0, config.maxVerifyAttempts - otp.attempts - 1)
    return { ok: false, error: `Incorrect code. ${remaining} attempt${remaining !== 1 ? 's' : ''} left.` }
  }

  // Only one request can flip used=false → true, so a code works once.
  const claimed = await prisma.emailOtp.updateMany({ where: { id: otp.id, used: false }, data: { used: true } })
  if (claimed.count === 0) return { ok: false, error: 'Code expired or not found. Request a new one.' }
  return { ok: true }
}

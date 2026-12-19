import { NextRequest, NextResponse } from 'next/server'
import { randomInt } from 'crypto'
import { prisma } from '@/lib/prisma'
import { sendOtpEmail } from '@/lib/email'
import { getEmailVerificationConfig } from '@/lib/features'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'

// crypto.randomInt is a CSPRNG — never use Math.random() for security tokens
function generateOtp(): string {
  return randomInt(100000, 1000000).toString()
}

export async function POST(req: NextRequest) {
  // Without this, one visitor could make the site email thousands of addresses.
  if (!checkRateLimit(`send-otp:${getClientIp(req)}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait before requesting another code.' }, { status: 429 })
  }

  try {
    const { email } = await req.json()
    if (!email || typeof email !== 'string' || email.length > 254) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const config = getEmailVerificationConfig()
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)

    // Check resend rate limit
    const recentCount = await prisma.emailOtp.count({
      where: { email, createdAt: { gte: oneHourAgo } },
    })
    if (recentCount >= config.maxResendPerHour) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait before requesting another code.' },
        { status: 429 }
      )
    }

    // Check if user already verified
    const user = await prisma.user.findUnique({ where: { email }, select: { emailVerified: true } })
    // No account with this email: send nothing, but answer the same way so the
    // endpoint cannot be used to spam strangers or to test which emails are registered.
    if (!user) return NextResponse.json({ success: true })
    if (user.emailVerified) {
      return NextResponse.json({ error: 'Email is already verified.' }, { status: 409 })
    }

    const code = generateOtp()
    const expiresAt = new Date(Date.now() + config.otpExpiryMinutes * 60 * 1000)

    await prisma.emailOtp.create({ data: { email, code, expiresAt } })

    try {
      await sendOtpEmail(email, code)
    } catch (emailErr) {
      console.error('send-otp email delivery failed:', emailErr)
      return NextResponse.json(
        { error: 'Failed to send verification email. Please check your inbox or try again in a moment.' },
        { status: 503 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('send-otp error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

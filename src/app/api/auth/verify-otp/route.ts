import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { consumeOtp } from '@/lib/otp'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'

export async function POST(req: NextRequest) {
  try {
    if (!checkRateLimit(`verify-otp:${getClientIp(req)}`, 30, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 })
    }

    const body = await req.json().catch(() => null)
    const email = typeof body?.email === 'string' ? body.email : ''
    const code = typeof body?.code === 'string' ? body.code.trim() : ''
    if (!email || !code) {
      return NextResponse.json({ error: 'Email and code are required' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })
    if (!user) {
      return NextResponse.json({ error: 'Code expired or not found. Please request a new one.' }, { status: 400 })
    }

    const result = await consumeOtp(email, code)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('verify-otp error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

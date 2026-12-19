import { NextAuthOptions } from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from './prisma'
import { isEmailVerificationEnabled } from './features'
import { verifyTurnstile } from './turnstile'
import { makeUniqueUsername } from './utils/username'
import { consumeOtp } from './otp'
import { checkRateLimit } from './rateLimit'
import { isPublishedPassword } from './utils/password'

// How often a signed-in session re-reads the user's role and active flag from the
// database, so a removed moderator or a deactivated account loses access within minutes
// instead of keeping it until the 30-day session expires.
const ROLE_RECHECK_MS = 5 * 60 * 1000

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as NextAuthOptions['adapter'],
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        cfToken: { label: 'CF Token', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        // Bot protection
        const humanVerified = await verifyTurnstile(credentials.cfToken)
        if (!humanVerified) throw new Error('BotDetected')

        // Slow down password guessing against one account (10 tries per 15 minutes).
        if (!checkRateLimit(`login:${credentials.email.trim().toLowerCase()}`, 10, 15 * 60 * 1000)) {
          throw new Error('TooManyAttempts')
        }

        // These passwords are printed in the public seed scripts, so they never unlock an account.
        if (isPublishedPassword(credentials.password)) return null

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        })

        if (!user || !user.passwordHash) return null
        if (!user.isActive) return null

        const valid = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!valid) return null

        if (isEmailVerificationEnabled() && !user.emailVerified) {
          throw new Error('EmailNotVerified')
        }

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          email: user.email,
          image: user.image,
          role: user.role,
          emailVerified: user.emailVerified,
        }
      },
    }),
    CredentialsProvider({
      id: 'email-otp',
      name: 'email-otp',
      credentials: {
        email: { label: 'Email', type: 'email' },
        code: { label: 'Code', type: 'text' },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase()
        const code = credentials?.code?.trim()
        if (!email || !code) return null

        const user = await prisma.user.findUnique({ where: { email } })
        if (!user || !user.isActive || user.role !== 'USER') return null

        const result = await consumeOtp(email, code)
        if (!result.ok) throw new Error(result.error)

        const verifiedAt = user.emailVerified ?? new Date()
        if (!user.emailVerified) {
          await prisma.user.update({ where: { id: user.id }, data: { emailVerified: verifiedAt } })
        }

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          email: user.email,
          image: user.image,
          role: user.role,
          emailVerified: verifiedAt,
        }
      },
    }),
  ],
  events: {
    // Auto-generate username for Google OAuth users who don't have one yet
    async signIn({ user, account }) {
      if (account?.provider === 'google' && user.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: { username: true, name: true, email: true },
        })
        if (dbUser && !dbUser.username) {
          const username = await makeUniqueUsername(dbUser.name, dbUser.email ?? '')
          await prisma.user.update({ where: { id: user.id }, data: { username } })
        }
      }
    },
  },
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id
        token.role = (user as { role?: string }).role ?? 'USER'
        token.username = (user as { username?: string | null }).username ?? null
        // Google users always have emailVerified set; credentials users may not
        const u = user as { emailVerified?: Date | boolean | null }
        token.emailVerified = u.emailVerified != null && u.emailVerified !== false
        token.roleCheckedAt = Date.now()
      }
      // Keep the role in the session in step with the database. A deactivated or deleted
      // account is treated as an ordinary user, so it can never reach admin pages or APIs.
      const checkedAt = typeof token.roleCheckedAt === 'number' ? token.roleCheckedAt : 0
      if (!user && token.id && Date.now() - checkedAt > ROLE_RECHECK_MS) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { role: true, isActive: true },
          })
          token.role = dbUser && dbUser.isActive ? dbUser.role : 'USER'
          token.roleCheckedAt = Date.now()
        } catch {
          // Database briefly unreachable: keep the current role and try again next request.
        }
      }
      // Re-fetch on session update (e.g. after OTP verification or username change)
      if (trigger === 'update') {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { emailVerified: true, username: true },
        })
        token.emailVerified = dbUser?.emailVerified != null
        token.username = dbUser?.username ?? null
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.emailVerified = token.emailVerified as boolean
        session.user.username = (token.username as string | null | undefined) ?? null
      }
      return session
    },
  },
}

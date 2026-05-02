import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { tanstackStartCookies } from 'better-auth/tanstack-start'

import { db } from '../db/client'
import * as schema from '../db/schema'
import { env } from '../env'

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [
    env.BETTER_AUTH_URL,
    // Allow alternate dev ports without forcing devs to edit BETTER_AUTH_URL.
    ...(env.NODE_ENV !== 'production'
      ? ['http://localhost:3000', 'http://localhost:3100']
      : []),
  ],
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
    usePlural: true,
  }),
  advanced: {
    database: {
      generateId: 'uuid',
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      role: {
        type: ['master', 'student'] as const,
        required: true,
        input: true,
      },
      currentBelt: {
        type: ['white', 'blue', 'purple', 'brown', 'black'] as const,
        required: false,
        defaultValue: 'white',
        input: false,
      },
      stripes: {
        type: 'number',
        required: false,
        defaultValue: 0,
        input: false,
      },
    },
  },
  plugins: [tanstackStartCookies()],
})

export type Auth = typeof auth

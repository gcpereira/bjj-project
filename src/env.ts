import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  DATABASE_URL: z.string().url(),
  DATABASE_URL_UNPOOLED: z.string().url().optional(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
  RESEND_API_KEY: z.string().optional(),
})

// env.ts is server-only but TanStack Start bundles route files for both
// client and server. import.meta.env.SSR is replaced at build time by Vite:
// true in the server bundle, false in the browser bundle — so the browser
// branch is dead-code-eliminated and no Node.js-only code runs there.
let envData: z.infer<typeof schema>

if (typeof document === 'undefined') {
  const raw: Record<string, string | undefined> = { ...process.env }

  if (!raw.BETTER_AUTH_SECRET && raw.BETTER_AUTH_API_KEY) {
    raw.BETTER_AUTH_SECRET = raw.BETTER_AUTH_API_KEY
  }

  for (const key of Object.keys(raw)) {
    if (raw[key] === '') raw[key] = undefined
  }

  const parsed = schema.safeParse(raw)

  if (!parsed.success) {
    console.error(
      'Invalid environment variables:',
      parsed.error.flatten().fieldErrors,
    )
    throw new Error('Invalid environment variables')
  }

  envData = parsed.data
} else {
  envData = {} as z.infer<typeof schema>
}

export const env = envData

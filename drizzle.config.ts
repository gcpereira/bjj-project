import { config as loadDotenv } from 'dotenv'
import { defineConfig } from 'drizzle-kit'

loadDotenv({ path: '.env.local' })
loadDotenv()

const url =
  process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL?.trim()

if (!url) {
  throw new Error(
    'DATABASE_URL (or DATABASE_URL_UNPOOLED) must be set to run drizzle-kit',
  )
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url },
  casing: 'snake_case',
})

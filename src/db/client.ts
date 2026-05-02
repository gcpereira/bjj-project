import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'

import { env } from '../env'
import * as schema from './schema'

// client.ts is server-only. Guard with typeof document === 'undefined' so it
// doesn't execute Node.js/Neon code in the browser.
const isServer = typeof document === 'undefined'

const sql = isServer
  ? neon(env.DATABASE_URL)
  : (null as unknown as ReturnType<typeof neon>)

export const db = isServer
  ? drizzle({ client: sql, schema, casing: 'snake_case' })
  : (null as unknown as ReturnType<typeof drizzle<typeof schema>>)

export type DB = typeof db

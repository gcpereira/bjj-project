import { createServerFn } from '@tanstack/react-start'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '../db/client'
import { users } from '../db/schema'
import { requireUser } from './auth-helpers'

const beltSchema = z.enum(['white', 'blue', 'purple', 'brown', 'black'])

// Called once right after signUp.email to set the role the user chose.
// Only permitted within 10 minutes of account creation to prevent
// users changing roles freely after the fact.
export const setOwnRole = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ role: z.enum(['master', 'student']) }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000)
    if (user.createdAt < tenMinutesAgo) {
      throw new Error('Role só pode ser definido no momento do cadastro.')
    }
    await db
      .update(users)
      .set({ role: data.role, updatedAt: new Date() })
      .where(eq(users.id, user.id))
    return { ok: true }
  })

export const updateProfile = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      name: z.string().trim().min(1).max(80).optional(),
      currentBelt: beltSchema.optional(),
      stripes: z.number().int().min(0).max(4).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    const updates: {
      name?: string
      currentBelt?: 'white' | 'blue' | 'purple' | 'brown' | 'black'
      stripes?: number
      updatedAt: Date
    } = { updatedAt: new Date() }

    if (data.name !== undefined) updates.name = data.name
    if (data.currentBelt !== undefined) updates.currentBelt = data.currentBelt
    if (data.stripes !== undefined) updates.stripes = data.stripes

    if (
      updates.name === undefined &&
      updates.currentBelt === undefined &&
      updates.stripes === undefined
    ) {
      return { ok: true, changed: false as const }
    }

    await db.update(users).set(updates).where(eq(users.id, user.id))
    return { ok: true, changed: true as const }
  })

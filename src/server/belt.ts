import { createServerFn } from '@tanstack/react-start'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '../db/client'
import { beltHistory, users } from '../db/schema'
import { requireMasterOf, requireUser } from './auth-helpers'

const beltSchema = z.enum(['white', 'blue', 'purple', 'brown', 'black'])

async function resolveTargetStudent(
  userId: string,
  role: 'master' | 'student',
  studentId?: string,
): Promise<string> {
  if (role === 'master') {
    if (!studentId) throw new Error('Selecione um aluno.')
    await requireMasterOf(studentId)
    return studentId
  }
  return userId
}

export const listBeltHistory = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ studentId: z.string().uuid().optional() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    const targetId = await resolveTargetStudent(
      user.id,
      user.role,
      data.studentId,
    )

    return db
      .select({
        id: beltHistory.id,
        belt: beltHistory.belt,
        stripes: beltHistory.stripes,
        awardedAt: beltHistory.awardedAt,
        notes: beltHistory.notes,
        createdAt: beltHistory.createdAt,
      })
      .from(beltHistory)
      .where(eq(beltHistory.studentId, targetId))
      .orderBy(desc(beltHistory.awardedAt))
  })

export const recordPromotion = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      studentId: z.string().uuid().optional(),
      belt: beltSchema,
      stripes: z.number().int().min(0).max(4),
      awardedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      notes: z.string().trim().max(1000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    const targetId = await resolveTargetStudent(
      user.id,
      user.role,
      data.studentId,
    )

    const [row] = await db
      .insert(beltHistory)
      .values({
        studentId: targetId,
        belt: data.belt,
        stripes: data.stripes,
        awardedAt: data.awardedAt,
        notes: data.notes ?? null,
      })
      .returning({ id: beltHistory.id })
    if (!row) throw new Error('Falha ao registrar promoção.')

    // Update user's current belt and stripes to reflect latest promotion.
    await db
      .update(users)
      .set({ currentBelt: data.belt, stripes: data.stripes, updatedAt: new Date() })
      .where(eq(users.id, targetId))

    return { id: row.id }
  })

export const deletePromotion = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    const [row] = await db
      .select({ id: beltHistory.id, studentId: beltHistory.studentId })
      .from(beltHistory)
      .where(eq(beltHistory.id, data.id))
      .limit(1)
    if (!row) throw new Error('Promoção não encontrada.')

    // Verify access: own record or linked master.
    if (user.role === 'master') {
      await requireMasterOf(row.studentId)
    } else if (row.studentId !== user.id) {
      throw new Error('Promoção não encontrada.')
    }

    await db.delete(beltHistory).where(eq(beltHistory.id, data.id))
    return { ok: true }
  })

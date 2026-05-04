import { createServerFn } from '@tanstack/react-start'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '../db/client'
import {
  masterComments,
  masterStudent,
  milestones,
  positions,
  rolesLog,
  techniques,
  trainingSessions,
  users,
} from '../db/schema'
import { requireMasterOf, requireUser } from './auth-helpers'

const milestoneStatusSchema = z.enum(['active', 'achieved', 'dropped'])
const commentEntitySchema = z.enum([
  'role',
  'session',
  'milestone',
  'technique',
])

// Returns linked student IDs for a master (empty array if not master).
async function getLinkedStudentIds(masterId: string): Promise<string[]> {
  const rows = await db
    .select({ studentId: masterStudent.studentId })
    .from(masterStudent)
    .where(eq(masterStudent.masterId, masterId))
  return rows.map((r) => r.studentId)
}

// Verifies caller can read/write a milestone (student = own, master = linked).
async function assertMilestoneAccess(
  milestoneId: string,
  userId: string,
  role: 'master' | 'student',
): Promise<{ studentId: string }> {
  const [row] = await db
    .select({ studentId: milestones.studentId })
    .from(milestones)
    .where(eq(milestones.id, milestoneId))
    .limit(1)
  if (!row) throw new Error('Meta não encontrada.')

  if (role === 'student') {
    if (row.studentId !== userId) throw new Error('Meta não encontrada.')
  } else {
    await requireMasterOf(row.studentId)
  }
  return row
}

export const listMilestones = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ studentId: z.string().uuid().optional() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    const targetStudentId =
      user.role === 'student' ? user.id : (data.studentId ?? null)

    if (!targetStudentId) {
      return [] as Array<never>
    }

    // Master must be linked to the target student.
    if (user.role === 'master') {
      await requireMasterOf(targetStudentId)
    } else if (targetStudentId !== user.id) {
      throw new Error('Acesso negado.')
    }

    const rows = await db
      .select({
        id: milestones.id,
        studentId: milestones.studentId,
        createdBy: milestones.createdBy,
        title: milestones.title,
        description: milestones.description,
        targetDate: milestones.targetDate,
        status: milestones.status,
        linkedPositionId: milestones.linkedPositionId,
        linkedPositionName: positions.name,
        linkedTechniqueId: milestones.linkedTechniqueId,
        linkedTechniqueName: techniques.name,
        linkedTechniqueKind: techniques.kind,
        createdAt: milestones.createdAt,
        updatedAt: milestones.updatedAt,
      })
      .from(milestones)
      .leftJoin(positions, eq(positions.id, milestones.linkedPositionId))
      .leftJoin(techniques, eq(techniques.id, milestones.linkedTechniqueId))
      .where(eq(milestones.studentId, targetStudentId))
      .orderBy(asc(milestones.status), desc(milestones.createdAt))

    if (rows.length === 0) return []

    const milestoneIds = rows.map((r) => r.id)
    const comments = await db
      .select({
        id: masterComments.id,
        milestoneId: masterComments.entityId,
        authorId: masterComments.authorId,
        authorName: users.name,
        content: masterComments.content,
        createdAt: masterComments.createdAt,
      })
      .from(masterComments)
      .innerJoin(users, eq(users.id, masterComments.authorId))
      .where(
        and(
          eq(masterComments.entityType, 'milestone'),
          inArray(masterComments.entityId, milestoneIds),
        ),
      )
      .orderBy(asc(masterComments.createdAt))

    const commentsByMilestone = new Map<
      string,
      Array<(typeof comments)[number]>
    >()
    for (const c of comments) {
      const list = commentsByMilestone.get(c.milestoneId) ?? []
      list.push(c)
      commentsByMilestone.set(c.milestoneId, list)
    }

    return rows.map((r) => ({
      ...r,
      comments: commentsByMilestone.get(r.id) ?? [],
    }))
  })

export const createMilestone = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      studentId: z.string().uuid().optional(),
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().max(2000).optional(),
      targetDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      linkedPositionId: z.string().uuid().optional(),
      linkedTechniqueId: z.string().uuid().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    let targetStudentId: string
    if (user.role === 'master') {
      if (!data.studentId) throw new Error('Selecione um aluno.')
      await requireMasterOf(data.studentId)
      targetStudentId = data.studentId
    } else {
      targetStudentId = user.id
    }

    const [row] = await db
      .insert(milestones)
      .values({
        studentId: targetStudentId,
        createdBy: user.id,
        title: data.title,
        description: data.description ?? null,
        targetDate: data.targetDate ?? null,
        linkedPositionId: data.linkedPositionId ?? null,
        linkedTechniqueId: data.linkedTechniqueId ?? null,
      })
      .returning({ id: milestones.id })
    if (!row) throw new Error('Falha ao criar meta.')
    return { id: row.id }
  })

export const updateMilestone = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      id: z.string().uuid(),
      title: z.string().trim().min(1).max(200).optional(),
      description: z.string().trim().max(2000).nullable().optional(),
      targetDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable()
        .optional(),
      status: milestoneStatusSchema.optional(),
      linkedPositionId: z.string().uuid().nullable().optional(),
      linkedTechniqueId: z.string().uuid().nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    await assertMilestoneAccess(data.id, user.id, user.role)

    type Updates = {
      title?: string
      description?: string | null
      targetDate?: string | null
      status?: 'active' | 'achieved' | 'dropped'
      linkedPositionId?: string | null
      linkedTechniqueId?: string | null
      updatedAt: Date
    }
    const updates: Updates = { updatedAt: new Date() }
    if (data.title !== undefined) updates.title = data.title
    if (data.description !== undefined) updates.description = data.description
    if (data.targetDate !== undefined) updates.targetDate = data.targetDate
    if (data.status !== undefined) updates.status = data.status
    if (data.linkedPositionId !== undefined)
      updates.linkedPositionId = data.linkedPositionId
    if (data.linkedTechniqueId !== undefined)
      updates.linkedTechniqueId = data.linkedTechniqueId

    await db.update(milestones).set(updates).where(eq(milestones.id, data.id))
    return { ok: true }
  })

export const deleteMilestone = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    await assertMilestoneAccess(data.id, user.id, user.role)
    await db.delete(milestones).where(eq(milestones.id, data.id))
    return { ok: true }
  })

export const addComment = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      entityType: commentEntitySchema,
      entityId: z.string().uuid(),
      content: z.string().trim().min(1).max(2000),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireMasterOf(
      await resolveEntityStudentId(data.entityType, data.entityId),
    )

    const [row] = await db
      .insert(masterComments)
      .values({
        authorId: user.id,
        entityType: data.entityType,
        entityId: data.entityId,
        content: data.content,
      })
      .returning({ id: masterComments.id })
    if (!row) throw new Error('Falha ao salvar comentário.')
    return { id: row.id }
  })

export const deleteComment = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    const [owned] = await db
      .select({ id: masterComments.id })
      .from(masterComments)
      .where(
        and(
          eq(masterComments.id, data.id),
          eq(masterComments.authorId, user.id),
        ),
      )
      .limit(1)
    if (!owned) throw new Error('Comentário não encontrado.')
    await db.delete(masterComments).where(eq(masterComments.id, data.id))
    return { ok: true }
  })

// Returns the studentId that owns the given entity (used for authorization).
async function resolveEntityStudentId(
  entityType: string,
  entityId: string,
): Promise<string> {
  if (entityType === 'milestone') {
    const [row] = await db
      .select({ studentId: milestones.studentId })
      .from(milestones)
      .where(eq(milestones.id, entityId))
      .limit(1)
    if (!row) throw new Error('Entidade não encontrada.')
    return row.studentId
  }

  if (entityType === 'session') {
    const [row] = await db
      .select({ studentId: trainingSessions.studentId })
      .from(trainingSessions)
      .where(eq(trainingSessions.id, entityId))
      .limit(1)
    if (!row) throw new Error('Entidade não encontrada.')
    return row.studentId
  }

  if (entityType === 'role') {
    const [row] = await db
      .select({ studentId: trainingSessions.studentId })
      .from(rolesLog)
      .innerJoin(trainingSessions, eq(trainingSessions.id, rolesLog.sessionId))
      .where(eq(rolesLog.id, entityId))
      .limit(1)
    if (!row) throw new Error('Entidade não encontrada.')
    return row.studentId
  }

  throw new Error(`Tipo de entidade não suportado: ${entityType}`)
}

export { getLinkedStudentIds }

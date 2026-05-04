import { createServerFn } from '@tanstack/react-start'
import { and, asc, desc, eq, inArray, lt, sql } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '../db/client'
import {
  masterComments,
  positions,
  rolesLog,
  sessionTechniques,
  techniques,
  trainingSessions,
  users,
} from '../db/schema'
import { requireMasterOf, requireUser } from './auth-helpers'

const sessionTypeSchema = z.enum(['class', 'open_mat'])
const roleResultSchema = z.enum(['won', 'lost', 'draw'])
const subCategorySchema = z.enum([
  'choke',
  'armlock',
  'leglock',
  'other',
  'none',
])

function todayDateString(): string {
  // YYYY-MM-DD in local time. Postgres `date` accepts ISO 8601.
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

async function findSessionIdByDate(
  userId: string,
  date: string,
): Promise<string | null> {
  const [row] = await db
    .select({ id: trainingSessions.id })
    .from(trainingSessions)
    .where(
      and(
        eq(trainingSessions.studentId, userId),
        eq(trainingSessions.date, date),
      ),
    )
    .orderBy(desc(trainingSessions.createdAt))
    .limit(1)
  return row?.id ?? null
}

async function verifySessionOwnership(
  sessionId: string,
  userId: string,
): Promise<void> {
  const [owned] = await db
    .select({ id: trainingSessions.id })
    .from(trainingSessions)
    .where(
      and(
        eq(trainingSessions.id, sessionId),
        eq(trainingSessions.studentId, userId),
      ),
    )
    .limit(1)
  if (!owned) throw new Error('Sessão não encontrada.')
}

export const getTodayTraining = createServerFn({ method: 'GET' })
  .inputValidator(
    z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    const date = data.date ?? todayDateString()

    const [session] = await db
      .select()
      .from(trainingSessions)
      .where(
        and(
          eq(trainingSessions.studentId, user.id),
          eq(trainingSessions.date, date),
        ),
      )
      .orderBy(desc(trainingSessions.createdAt))
      .limit(1)

    if (!session) {
      return { session: null, roles: [] as Array<never>, taught: [] as Array<never> }
    }

    const roles = await db
      .select({
        id: rolesLog.id,
        result: rolesLog.result,
        endPositionId: rolesLog.endPositionId,
        endPositionName: positions.name,
        endPositionSide: positions.side,
        submissionCategory: rolesLog.submissionCategory,
        submissionId: rolesLog.submissionId,
        submissionName: techniques.name,
        partnerDescription: rolesLog.partnerDescription,
        notes: rolesLog.notes,
        createdAt: rolesLog.createdAt,
      })
      .from(rolesLog)
      .innerJoin(positions, eq(positions.id, rolesLog.endPositionId))
      .leftJoin(techniques, eq(techniques.id, rolesLog.submissionId))
      .where(eq(rolesLog.sessionId, session.id))
      .orderBy(desc(rolesLog.createdAt))

    const taught = await db
      .select({
        id: sessionTechniques.id,
        techniqueId: sessionTechniques.techniqueId,
        techniqueName: techniques.name,
        techniqueKind: techniques.kind,
        positionId: sessionTechniques.positionId,
        positionName: positions.name,
        positionSide: positions.side,
        notes: sessionTechniques.notes,
        createdAt: sessionTechniques.createdAt,
      })
      .from(sessionTechniques)
      .innerJoin(techniques, eq(techniques.id, sessionTechniques.techniqueId))
      .leftJoin(positions, eq(positions.id, sessionTechniques.positionId))
      .where(eq(sessionTechniques.sessionId, session.id))
      .orderBy(desc(sessionTechniques.createdAt))

    return { session, roles, taught }
  },
)

export const startTodaySession = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      academyName: z.string().trim().min(1).max(120),
      type: sessionTypeSchema,
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    const existing = await findSessionIdByDate(user.id, data.date)
    if (existing) {
      await db
        .update(trainingSessions)
        .set({
          academyName: data.academyName,
          type: data.type,
          updatedAt: new Date(),
        })
        .where(eq(trainingSessions.id, existing))
      return { id: existing, created: false as const }
    }
    const [row] = await db
      .insert(trainingSessions)
      .values({
        studentId: user.id,
        date: data.date,
        academyName: data.academyName,
        type: data.type,
      })
      .returning({ id: trainingSessions.id })
    if (!row) throw new Error('Falha ao criar sessão.')
    return { id: row.id, created: true as const }
  })

export const logRole = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      sessionId: z.string().uuid(),
      result: roleResultSchema,
      endPositionId: z.string().uuid(),
      submissionCategory: subCategorySchema,
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    await verifySessionOwnership(data.sessionId, user.id)
    const [row] = await db
      .insert(rolesLog)
      .values({
        sessionId: data.sessionId,
        result: data.result,
        endPositionId: data.endPositionId,
        submissionCategory: data.submissionCategory,
      })
      .returning({ id: rolesLog.id })
    if (!row) throw new Error('Falha ao registrar rola.')
    return { id: row.id }
  })

export const enrichRole = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      id: z.string().uuid(),
      submissionId: z.string().uuid().nullable().optional(),
      partnerDescription: z.string().trim().max(280).nullable().optional(),
      notes: z.string().trim().max(1000).nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    // Verify ownership: role must belong to a session owned by this user.
    const [owned] = await db
      .select({ id: rolesLog.id })
      .from(rolesLog)
      .innerJoin(
        trainingSessions,
        eq(trainingSessions.id, rolesLog.sessionId),
      )
      .where(
        and(
          eq(rolesLog.id, data.id),
          eq(trainingSessions.studentId, user.id),
        ),
      )
      .limit(1)
    if (!owned) throw new Error('Role não encontrado.')

    type Updates = {
      submissionId?: string | null
      partnerDescription?: string | null
      notes?: string | null
      updatedAt: Date
    }
    const updates: Updates = { updatedAt: new Date() }
    if (data.submissionId !== undefined) updates.submissionId = data.submissionId
    if (data.partnerDescription !== undefined)
      updates.partnerDescription = data.partnerDescription
    if (data.notes !== undefined) updates.notes = data.notes

    await db.update(rolesLog).set(updates).where(eq(rolesLog.id, data.id))
    return { ok: true }
  })

export const deleteRole = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    // Verify ownership via join, then delete by id.
    const [owned] = await db
      .select({ id: rolesLog.id })
      .from(rolesLog)
      .innerJoin(
        trainingSessions,
        eq(trainingSessions.id, rolesLog.sessionId),
      )
      .where(
        and(
          eq(rolesLog.id, data.id),
          eq(trainingSessions.studentId, user.id),
        ),
      )
      .limit(1)
    if (!owned) throw new Error('Role não encontrado.')

    await db.delete(rolesLog).where(eq(rolesLog.id, data.id))
    return { ok: true }
  })

export const updateSessionDetails = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      sessionId: z.string().uuid(),
      academyName: z.string().trim().min(1).max(120).optional(),
      type: sessionTypeSchema.optional(),
      notes: z.string().trim().max(2000).nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    await verifySessionOwnership(data.sessionId, user.id)

    type Updates = {
      academyName?: string
      type?: 'class' | 'open_mat'
      notes?: string | null
      updatedAt: Date
    }
    const updates: Updates = { updatedAt: new Date() }
    if (data.academyName !== undefined) updates.academyName = data.academyName
    if (data.type !== undefined) updates.type = data.type
    if (data.notes !== undefined) updates.notes = data.notes

    await db
      .update(trainingSessions)
      .set(updates)
      .where(eq(trainingSessions.id, data.sessionId))
    return { ok: true }
  })

export const listLastAcademy = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { user } = await requireUser()
    const [row] = await db
      .select({ academyName: trainingSessions.academyName })
      .from(trainingSessions)
      .where(eq(trainingSessions.studentId, user.id))
      .orderBy(desc(trainingSessions.createdAt))
      .limit(1)
    return row?.academyName ?? null
  },
)

export const listPositionsOrdered = createServerFn({ method: 'GET' }).handler(
  async () => {
    return db
      .select({
        id: positions.id,
        name: positions.name,
        side: positions.side,
      })
      .from(positions)
      .orderBy(asc(positions.side), asc(positions.name))
  },
)

export const listAllTechniques = createServerFn({ method: 'GET' }).handler(
  async () => {
    await requireUser()
    return db
      .select({
        id: techniques.id,
        name: techniques.name,
        positionId: techniques.positionId,
        kind: techniques.kind,
        allowedFromBelt: techniques.allowedFromBelt,
      })
      .from(techniques)
      .orderBy(asc(techniques.kind), asc(techniques.name))
  },
)

export const addSessionTechnique = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      sessionId: z.string().uuid(),
      techniqueId: z.string().uuid(),
      positionId: z.string().uuid().nullable().optional(),
      notes: z.string().trim().max(1000).nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    await verifySessionOwnership(data.sessionId, user.id)
    const [row] = await db
      .insert(sessionTechniques)
      .values({
        sessionId: data.sessionId,
        techniqueId: data.techniqueId,
        positionId: data.positionId ?? null,
        notes: data.notes ?? null,
      })
      .returning({ id: sessionTechniques.id })
    if (!row) throw new Error('Falha ao registrar técnica.')
    return { id: row.id }
  })

export const deleteSessionTechnique = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    const [owned] = await db
      .select({ id: sessionTechniques.id })
      .from(sessionTechniques)
      .innerJoin(
        trainingSessions,
        eq(trainingSessions.id, sessionTechniques.sessionId),
      )
      .where(
        and(
          eq(sessionTechniques.id, data.id),
          eq(trainingSessions.studentId, user.id),
        ),
      )
      .limit(1)
    if (!owned) throw new Error('Técnica não encontrada.')

    await db.delete(sessionTechniques).where(eq(sessionTechniques.id, data.id))
    return { ok: true }
  })

export const listSubmissionsForCategory = createServerFn({ method: 'GET' })
  .inputValidator(
    z.object({
      category: subCategorySchema,
    }),
  )
  .handler(async ({ data }) => {
    if (data.category === 'none') return []
    const rows = await db
      .select({
        id: techniques.id,
        name: techniques.name,
        allowedFromBelt: techniques.allowedFromBelt,
      })
      .from(techniques)
      .where(
        and(
          eq(techniques.kind, 'submission'),
          eq(techniques.category, data.category),
        ),
      )
      .orderBy(asc(techniques.allowedFromBelt), asc(techniques.name))
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      allowedFromBelt: r.allowedFromBelt as
        | 'white'
        | 'blue'
        | 'purple'
        | 'brown'
        | 'black',
    }))
  })

export const getProfileStats = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { user } = await requireUser()

    const sessionSubquery = db
      .select({ id: trainingSessions.id })
      .from(trainingSessions)
      .where(eq(trainingSessions.studentId, user.id))

    // Total sessions
    const [sessionCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(trainingSessions)
      .where(eq(trainingSessions.studentId, user.id))

    // Overall rola stats
    const [rolaCount] = await db
      .select({
        total: sql<number>`count(*)::int`,
        won: sql<number>`count(*) filter (where ${rolesLog.result} = 'won')::int`,
        lost: sql<number>`count(*) filter (where ${rolesLog.result} = 'lost')::int`,
        draw: sql<number>`count(*) filter (where ${rolesLog.result} = 'draw')::int`,
      })
      .from(rolesLog)
      .where(sql`${rolesLog.sessionId} in ${sessionSubquery}`)

    // Top 5 end positions (with W/L/D)
    const topPositions = await db
      .select({
        positionId: positions.id,
        positionName: positions.name,
        positionSide: positions.side,
        total: sql<number>`count(*)::int`,
        won: sql<number>`count(*) filter (where ${rolesLog.result} = 'won')::int`,
        lost: sql<number>`count(*) filter (where ${rolesLog.result} = 'lost')::int`,
        draw: sql<number>`count(*) filter (where ${rolesLog.result} = 'draw')::int`,
      })
      .from(rolesLog)
      .innerJoin(positions, eq(positions.id, rolesLog.endPositionId))
      .where(sql`${rolesLog.sessionId} in ${sessionSubquery}`)
      .groupBy(positions.id, positions.name, positions.side)
      .orderBy(sql`count(*) desc`)
      .limit(5)

    // Top 5 finalizações sofridas (result='lost' + submissionId set)
    const topSuffered = await db
      .select({
        techniqueName: techniques.name,
        count: sql<number>`count(*)::int`,
      })
      .from(rolesLog)
      .innerJoin(techniques, eq(techniques.id, rolesLog.submissionId))
      .where(
        and(
          sql`${rolesLog.sessionId} in ${sessionSubquery}`,
          eq(rolesLog.result, 'lost'),
          sql`${rolesLog.submissionId} is not null`,
        ),
      )
      .groupBy(techniques.id, techniques.name)
      .orderBy(sql`count(*) desc`)
      .limit(5)

    // Top 5 finalizações aplicadas (result='won' + submissionId set)
    const topApplied = await db
      .select({
        techniqueName: techniques.name,
        count: sql<number>`count(*)::int`,
      })
      .from(rolesLog)
      .innerJoin(techniques, eq(techniques.id, rolesLog.submissionId))
      .where(
        and(
          sql`${rolesLog.sessionId} in ${sessionSubquery}`,
          eq(rolesLog.result, 'won'),
          sql`${rolesLog.submissionId} is not null`,
        ),
      )
      .groupBy(techniques.id, techniques.name)
      .orderBy(sql`count(*) desc`)
      .limit(5)

    // Top 5 técnicas mais passadas em aula
    const topTaught = await db
      .select({
        techniqueName: techniques.name,
        techniqueKind: techniques.kind,
        count: sql<number>`count(*)::int`,
      })
      .from(sessionTechniques)
      .innerJoin(techniques, eq(techniques.id, sessionTechniques.techniqueId))
      .innerJoin(
        trainingSessions,
        eq(trainingSessions.id, sessionTechniques.sessionId),
      )
      .where(eq(trainingSessions.studentId, user.id))
      .groupBy(techniques.id, techniques.name, techniques.kind)
      .orderBy(sql`count(*) desc`)
      .limit(5)

    return {
      sessions: sessionCount?.count ?? 0,
      rolas: {
        total: rolaCount?.total ?? 0,
        won: rolaCount?.won ?? 0,
        lost: rolaCount?.lost ?? 0,
        draw: rolaCount?.draw ?? 0,
      },
      topPositions,
      topSuffered,
      topApplied,
      topTaught,
    }
  },
)

export const getTrainingHistory = createServerFn({ method: 'GET' })
  .inputValidator(
    z.object({
      studentId: z.string().uuid().optional(),
      cursor: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      limit: z.number().int().min(1).max(50).default(20),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    let targetStudentId: string
    if (user.role === 'master') {
      if (!data.studentId) return { sessions: [], nextCursor: null }
      await requireMasterOf(data.studentId)
      targetStudentId = data.studentId
    } else {
      targetStudentId = user.id
    }

    const pageSize = data.limit ?? 20
    const whereClause = data.cursor
      ? and(
          eq(trainingSessions.studentId, targetStudentId),
          lt(trainingSessions.date, data.cursor),
        )
      : eq(trainingSessions.studentId, targetStudentId)

    const sessionRows = await db
      .select()
      .from(trainingSessions)
      .where(whereClause)
      .orderBy(desc(trainingSessions.date))
      .limit(pageSize + 1)

    const hasMore = sessionRows.length > pageSize
    const sessions = hasMore ? sessionRows.slice(0, pageSize) : sessionRows
    const nextCursor = hasMore ? (sessions.at(-1)?.date ?? null) : null
    if (sessions.length === 0) return { sessions: [], nextCursor: null }

    const sessionIds = sessions.map((s) => s.id)

    const roles = await db
      .select({
        id: rolesLog.id,
        sessionId: rolesLog.sessionId,
        result: rolesLog.result,
        endPositionId: rolesLog.endPositionId,
        endPositionName: positions.name,
        endPositionSide: positions.side,
        submissionCategory: rolesLog.submissionCategory,
        submissionId: rolesLog.submissionId,
        submissionName: techniques.name,
        partnerDescription: rolesLog.partnerDescription,
        notes: rolesLog.notes,
        createdAt: rolesLog.createdAt,
      })
      .from(rolesLog)
      .leftJoin(positions, eq(positions.id, rolesLog.endPositionId))
      .leftJoin(techniques, eq(techniques.id, rolesLog.submissionId))
      .where(inArray(rolesLog.sessionId, sessionIds))
      .orderBy(asc(rolesLog.createdAt))

    const taught = await db
      .select({
        id: sessionTechniques.id,
        sessionId: sessionTechniques.sessionId,
        techniqueId: sessionTechniques.techniqueId,
        techniqueName: techniques.name,
        techniqueKind: techniques.kind,
        positionId: sessionTechniques.positionId,
        positionName: positions.name,
        positionSide: positions.side,
        notes: sessionTechniques.notes,
      })
      .from(sessionTechniques)
      .leftJoin(techniques, eq(techniques.id, sessionTechniques.techniqueId))
      .leftJoin(positions, eq(positions.id, sessionTechniques.positionId))
      .where(inArray(sessionTechniques.sessionId, sessionIds))
      .orderBy(asc(sessionTechniques.id))

    const sessionComments = await db
      .select({
        id: masterComments.id,
        entityId: masterComments.entityId,
        authorId: masterComments.authorId,
        authorName: users.name,
        content: masterComments.content,
        createdAt: masterComments.createdAt,
      })
      .from(masterComments)
      .innerJoin(users, eq(users.id, masterComments.authorId))
      .where(
        and(
          eq(masterComments.entityType, 'session'),
          inArray(masterComments.entityId, sessionIds),
        ),
      )
      .orderBy(asc(masterComments.createdAt))

    const roleIds = roles.map((r) => r.id)
    const roleComments =
      roleIds.length > 0
        ? await db
            .select({
              id: masterComments.id,
              entityId: masterComments.entityId,
              authorId: masterComments.authorId,
              authorName: users.name,
              content: masterComments.content,
              createdAt: masterComments.createdAt,
            })
            .from(masterComments)
            .innerJoin(users, eq(users.id, masterComments.authorId))
            .where(
              and(
                eq(masterComments.entityType, 'role'),
                inArray(masterComments.entityId, roleIds),
              ),
            )
            .orderBy(asc(masterComments.createdAt))
        : []

    const rolesBySession = new Map<string, typeof roles>()
    for (const r of roles) {
      const list = rolesBySession.get(r.sessionId) ?? []
      list.push(r)
      rolesBySession.set(r.sessionId, list)
    }
    const taughtBySession = new Map<string, typeof taught>()
    for (const t of taught) {
      const list = taughtBySession.get(t.sessionId) ?? []
      list.push(t)
      taughtBySession.set(t.sessionId, list)
    }
    const commentsBySession = new Map<string, typeof sessionComments>()
    for (const c of sessionComments) {
      const list = commentsBySession.get(c.entityId) ?? []
      list.push(c)
      commentsBySession.set(c.entityId, list)
    }
    const commentsByRole = new Map<string, typeof roleComments>()
    for (const c of roleComments) {
      const list = commentsByRole.get(c.entityId) ?? []
      list.push(c)
      commentsByRole.set(c.entityId, list)
    }

    return {
      sessions: sessions.map((s) => ({
        ...s,
        roles: (rolesBySession.get(s.id) ?? []).map((r) => ({
          ...r,
          comments: commentsByRole.get(r.id) ?? [],
        })),
        taught: taughtBySession.get(s.id) ?? [],
        comments: commentsBySession.get(s.id) ?? [],
      })),
      nextCursor,
    }
  })

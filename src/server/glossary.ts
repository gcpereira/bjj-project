import { createServerFn } from '@tanstack/react-start'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '../db/client'
import { positions, techniques } from '../db/schema'
import { requireRole } from './auth-helpers'

const beltSchema = z.enum(['white', 'blue', 'purple', 'brown', 'black'])
const sideSchema = z.enum(['top', 'bottom', 'neutral'])
const categorySchema = z.enum(['choke', 'armlock', 'leglock', 'other'])

// ---- Positions ----

export const listPositions = createServerFn({ method: 'GET' }).handler(
  async () => {
    return db
      .select({
        id: positions.id,
        name: positions.name,
        side: positions.side,
        description: positions.description,
        isSeed: positions.isSeed,
        createdBy: positions.createdBy,
      })
      .from(positions)
      .orderBy(asc(positions.name), asc(positions.side))
  },
)

export const createPosition = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      name: z.string().trim().min(1).max(120),
      side: sideSchema,
      description: z.string().trim().max(800).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireRole('master')
    const [row] = await db
      .insert(positions)
      .values({
        name: data.name,
        side: data.side,
        description: data.description,
        createdBy: user.id,
        isSeed: false,
      })
      .onConflictDoNothing({ target: [positions.name, positions.side] })
      .returning({ id: positions.id })
    if (!row) throw new Error('Já existe uma posição com esse nome e lado.')
    return { id: row.id }
  })

export const updatePosition = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      id: z.string().uuid(),
      name: z.string().trim().min(1).max(120),
      side: sideSchema,
      description: z.string().trim().max(800).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireRole('master')
    const result = await db
      .update(positions)
      .set({
        name: data.name,
        side: data.side,
        description: data.description ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(positions.id, data.id), eq(positions.isSeed, false)))
      .returning({ id: positions.id })
    if (result.length === 0) {
      throw new Error('Posição não encontrada ou é seed (read-only).')
    }
    return { id: result[0]!.id }
  })

export const deletePosition = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    await requireRole('master')
    const result = await db
      .delete(positions)
      .where(and(eq(positions.id, data.id), eq(positions.isSeed, false)))
      .returning({ id: positions.id })
    if (result.length === 0) {
      throw new Error('Posição não encontrada ou é seed (read-only).')
    }
    return { id: result[0]!.id }
  })

// ---- Submissions (techniques where kind='submission') ----

type SubCategory = 'choke' | 'armlock' | 'leglock' | 'other'
type Belt = 'white' | 'blue' | 'purple' | 'brown' | 'black'

export const listSubmissions = createServerFn({ method: 'GET' }).handler(
  async () => {
    const rows = await db
      .select({
        id: techniques.id,
        name: techniques.name,
        category: techniques.category,
        allowedFromBelt: techniques.allowedFromBelt,
        description: techniques.description,
        isSeed: techniques.isSeed,
        createdBy: techniques.createdBy,
      })
      .from(techniques)
      .where(eq(techniques.kind, 'submission'))
      .orderBy(asc(techniques.allowedFromBelt), asc(techniques.name))
    return rows.map((r) => ({
      ...r,
      category: r.category as SubCategory,
      allowedFromBelt: r.allowedFromBelt as Belt,
    }))
  },
)

export const createSubmission = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      name: z.string().trim().min(1).max(120),
      category: categorySchema,
      allowedFromBelt: beltSchema,
      description: z.string().trim().max(800).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireRole('master')
    const [row] = await db
      .insert(techniques)
      .values({
        name: data.name,
        kind: 'submission',
        category: data.category,
        allowedFromBelt: data.allowedFromBelt,
        description: data.description,
        createdBy: user.id,
        isSeed: false,
      })
      .onConflictDoNothing()
      .returning({ id: techniques.id })
    if (!row) throw new Error('Já existe uma finalização com esse nome.')
    return { id: row.id }
  })

export const updateSubmission = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      id: z.string().uuid(),
      name: z.string().trim().min(1).max(120),
      category: categorySchema,
      allowedFromBelt: beltSchema,
      description: z.string().trim().max(800).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireRole('master')
    const result = await db
      .update(techniques)
      .set({
        name: data.name,
        category: data.category,
        allowedFromBelt: data.allowedFromBelt,
        description: data.description ?? null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(techniques.id, data.id),
          eq(techniques.kind, 'submission'),
          eq(techniques.isSeed, false),
        ),
      )
      .returning({ id: techniques.id })
    if (result.length === 0) {
      throw new Error('Finalização não encontrada ou é seed (read-only).')
    }
    return { id: result[0]!.id }
  })

export const deleteSubmission = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    await requireRole('master')
    const result = await db
      .delete(techniques)
      .where(
        and(
          eq(techniques.id, data.id),
          eq(techniques.kind, 'submission'),
          eq(techniques.isSeed, false),
        ),
      )
      .returning({ id: techniques.id })
    if (result.length === 0) {
      throw new Error('Finalização não encontrada ou é seed (read-only).')
    }
    return { id: result[0]!.id }
  })

// ---- Techniques ----

export const listTechniques = createServerFn({ method: 'GET' }).handler(
  async () => {
    return db
      .select({
        id: techniques.id,
        name: techniques.name,
        description: techniques.description,
        positionId: techniques.positionId,
        positionName: positions.name,
        positionSide: positions.side,
        videoUrl: techniques.videoUrl,
        createdBy: techniques.createdBy,
      })
      .from(techniques)
      .leftJoin(positions, eq(positions.id, techniques.positionId))
      .where(eq(techniques.kind, 'technique'))
      .orderBy(asc(techniques.name))
  },
)

export const createTechnique = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      name: z.string().trim().min(1).max(160),
      description: z.string().trim().max(2000).optional(),
      positionId: z.string().uuid().optional(),
      videoUrl: z.string().url().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireRole('master')
    const [row] = await db
      .insert(techniques)
      .values({
        name: data.name,
        kind: 'technique',
        description: data.description,
        positionId: data.positionId,
        videoUrl: data.videoUrl,
        createdBy: user.id,
      })
      .returning({ id: techniques.id })
    return { id: row!.id }
  })

export const updateTechnique = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      id: z.string().uuid(),
      name: z.string().trim().min(1).max(160),
      description: z.string().trim().max(2000).optional(),
      positionId: z.string().uuid().optional(),
      videoUrl: z.string().url().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireRole('master')
    const result = await db
      .update(techniques)
      .set({
        name: data.name,
        description: data.description ?? null,
        positionId: data.positionId ?? null,
        videoUrl: data.videoUrl ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(techniques.id, data.id), eq(techniques.kind, 'technique')))
      .returning({ id: techniques.id })
    if (result.length === 0) throw new Error('Técnica não encontrada.')
    return { id: result[0]!.id }
  })

export const deleteTechnique = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    await requireRole('master')
    const result = await db
      .delete(techniques)
      .where(and(eq(techniques.id, data.id), eq(techniques.kind, 'technique')))
      .returning({ id: techniques.id })
    if (result.length === 0) throw new Error('Técnica não encontrada.')
    return { id: result[0]!.id }
  })

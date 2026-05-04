import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '../db/client'
import { masterStudent, masterStudentProposals, users } from '../db/schema'
import { env } from '../env'
import { auth } from './auth'
import { getSession, requireRole, requireUser } from './auth-helpers'
import { buildInviteEmail, sendEmail } from './mail'

const PROPOSAL_TTL_DAYS = 7

function tokenOrThrow(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  let str = ''
  for (const b of bytes) str += String.fromCharCode(b)
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function ttlFromNow(): Date {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + PROPOSAL_TTL_DAYS)
  return d
}

function normalizeEmail(input: string): string {
  return input.trim().toLowerCase()
}

async function findUserByEmail(email: string) {
  const [row] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1)
  return row ?? null
}

export const proposeStudentByEmail = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({ email: z.string().email() }).transform((input) => ({
      email: normalizeEmail(input.email),
    })),
  )
  .handler(async ({ data }) => {
    const { user } = await requireRole('master')

    if (data.email === user.email) {
      throw new Error('Não dá pra convidar você mesmo.')
    }

    const target = await findUserByEmail(data.email)

    if (target && target.role === 'master') {
      throw new Error('Esse e-mail já é de um mestre.')
    }

    if (target) {
      const existingLink = await db
        .select({ studentId: masterStudent.studentId })
        .from(masterStudent)
        .where(
          and(
            eq(masterStudent.masterId, user.id),
            eq(masterStudent.studentId, target.id),
          ),
        )
        .limit(1)
      if (existingLink.length > 0) {
        throw new Error('Esse aluno já está vinculado a você.')
      }
    }

    const [existing] = await db
      .select({ id: masterStudentProposals.id })
      .from(masterStudentProposals)
      .where(
        and(
          eq(masterStudentProposals.initiatorUserId, user.id),
          eq(masterStudentProposals.targetEmail, data.email),
          eq(masterStudentProposals.status, 'pending'),
        ),
      )
      .limit(1)
    if (existing) {
      throw new Error('Já existe um convite pendente para esse e-mail.')
    }

    const [proposal] = await db
      .insert(masterStudentProposals)
      .values({
        kind: target ? 'master_invite_existing' : 'master_invite_new',
        initiatorUserId: user.id,
        targetUserId: target?.id ?? null,
        targetEmail: data.email,
        token: target ? null : tokenOrThrow(),
        expiresAt: ttlFromNow(),
      })
      .returning()

    if (!proposal) {
      throw new Error('Falha ao criar convite.')
    }

    if (proposal.kind === 'master_invite_new' && proposal.token) {
      const url = `${env.BETTER_AUTH_URL}/accept-invite?token=${proposal.token}`
      const { subject, text } = buildInviteEmail({
        inviterName: user.name,
        inviteUrl: url,
      })
      await sendEmail({ to: data.email, subject, text })
    }

    return { id: proposal.id, kind: proposal.kind }
  })

export const requestMasterByEmail = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({ email: z.string().email() }).transform((input) => ({
      email: normalizeEmail(input.email),
    })),
  )
  .handler(async ({ data }) => {
    const { user } = await requireRole('student')

    if (data.email === user.email) {
      throw new Error('Não dá pra pedir você mesmo como mestre.')
    }

    const target = await findUserByEmail(data.email)
    if (!target || target.role !== 'master') {
      throw new Error('Mestre não encontrado.')
    }

    const existingLink = await db
      .select({ studentId: masterStudent.studentId })
      .from(masterStudent)
      .where(
        and(
          eq(masterStudent.masterId, target.id),
          eq(masterStudent.studentId, user.id),
        ),
      )
      .limit(1)
    if (existingLink.length > 0) {
      throw new Error('Você já está vinculado a esse mestre.')
    }

    const [existing] = await db
      .select({ id: masterStudentProposals.id })
      .from(masterStudentProposals)
      .where(
        and(
          eq(masterStudentProposals.initiatorUserId, user.id),
          eq(masterStudentProposals.targetEmail, data.email),
          eq(masterStudentProposals.status, 'pending'),
        ),
      )
      .limit(1)
    if (existing) {
      throw new Error('Já existe um pedido pendente para esse mestre.')
    }

    const [proposal] = await db
      .insert(masterStudentProposals)
      .values({
        kind: 'student_request',
        initiatorUserId: user.id,
        targetUserId: target.id,
        targetEmail: data.email,
        expiresAt: ttlFromNow(),
      })
      .returning()

    if (!proposal) {
      throw new Error('Falha ao criar pedido.')
    }

    return { id: proposal.id }
  })

export const respondToProposal = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      proposalId: z.string().uuid(),
      accept: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    const { user } = await requireUser()

    const [proposal] = await db
      .select()
      .from(masterStudentProposals)
      .where(eq(masterStudentProposals.id, data.proposalId))
      .limit(1)

    if (!proposal) {
      throw new Error('Proposta não encontrada.')
    }
    if (proposal.targetUserId !== user.id) {
      throw new Error('Você não é o destinatário dessa proposta.')
    }
    if (proposal.status !== 'pending') {
      throw new Error('Essa proposta não está mais pendente.')
    }
    if (proposal.expiresAt.getTime() < Date.now()) {
      await db
        .update(masterStudentProposals)
        .set({ status: 'expired', respondedAt: new Date() })
        .where(eq(masterStudentProposals.id, proposal.id))
      throw new Error('Essa proposta expirou.')
    }

    if (!data.accept) {
      await db
        .update(masterStudentProposals)
        .set({ status: 'rejected', respondedAt: new Date() })
        .where(eq(masterStudentProposals.id, proposal.id))
      return { status: 'rejected' as const }
    }

    let masterId: string
    let studentId: string
    if (proposal.kind === 'master_invite_existing') {
      masterId = proposal.initiatorUserId
      studentId = proposal.targetUserId
    } else if (proposal.kind === 'student_request') {
      masterId = proposal.targetUserId
      studentId = proposal.initiatorUserId
    } else {
      throw new Error(
        'Convites por token devem ser aceitos via /accept-invite.',
      )
    }

    await db
      .insert(masterStudent)
      .values({ masterId, studentId })
      .onConflictDoNothing()
    await db
      .update(masterStudentProposals)
      .set({ status: 'accepted', respondedAt: new Date() })
      .where(eq(masterStudentProposals.id, proposal.id))

    return { status: 'accepted' as const }
  })

export const revokeProposal = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ proposalId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { user } = await requireUser()
    const result = await db
      .update(masterStudentProposals)
      .set({ status: 'revoked', respondedAt: new Date() })
      .where(
        and(
          eq(masterStudentProposals.id, data.proposalId),
          eq(masterStudentProposals.initiatorUserId, user.id),
          eq(masterStudentProposals.status, 'pending'),
        ),
      )
      .returning({ id: masterStudentProposals.id })
    if (result.length === 0) {
      throw new Error('Não foi possível revogar essa proposta.')
    }
    return { id: result[0]!.id }
  })

export const acceptInviteByToken = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      token: z.string().min(10),
      name: z.string().min(1).max(80),
      password: z.string().min(8).max(200),
    }),
  )
  .handler(async ({ data }) => {
    const [proposal] = await db
      .select()
      .from(masterStudentProposals)
      .where(
        and(
          eq(masterStudentProposals.token, data.token),
          eq(masterStudentProposals.kind, 'master_invite_new'),
        ),
      )
      .limit(1)

    if (!proposal) {
      throw new Error('Convite inválido.')
    }
    if (proposal.status !== 'pending') {
      throw new Error('Esse convite já foi usado, recusado ou revogado.')
    }
    if (proposal.expiresAt.getTime() < Date.now()) {
      await db
        .update(masterStudentProposals)
        .set({ status: 'expired', respondedAt: new Date() })
        .where(eq(masterStudentProposals.id, proposal.id))
      throw new Error('Esse convite expirou.')
    }

    const existing = await findUserByEmail(proposal.targetEmail)
    if (existing) {
      throw new Error(
        'Já existe uma conta com esse e-mail. Faça login e abra a caixa de entrada.',
      )
    }

    const request = getRequest()
    const result = await auth.api.signUpEmail({
      body: {
        email: proposal.targetEmail,
        password: data.password,
        name: data.name,
        role: 'student',
      },
      headers: request.headers,
      asResponse: true,
    })

    if (!result.ok) {
      const detail = await result.text().catch(() => '<no body>')
      throw new Error(`Falha ao criar conta: ${detail}`)
    }

    const created = await findUserByEmail(proposal.targetEmail)
    if (!created) {
      throw new Error('Conta não encontrada após criação.')
    }

    await db
      .insert(masterStudent)
      .values({
        masterId: proposal.initiatorUserId,
        studentId: created.id,
      })
      .onConflictDoNothing()

    await db
      .update(masterStudentProposals)
      .set({ status: 'accepted', respondedAt: new Date() })
      .where(eq(masterStudentProposals.id, proposal.id))

    return new Response(null, {
      status: 303,
      headers: {
        Location: '/',
        ...Object.fromEntries(result.headers),
      },
    })
  })

export const listInbox = createServerFn({ method: 'GET' }).handler(async () => {
  const { user } = await requireUser()
  const rows = await db
    .select({
      id: masterStudentProposals.id,
      kind: masterStudentProposals.kind,
      initiatorEmail: users.email,
      initiatorName: users.name,
      initiatorRole: users.role,
      expiresAt: masterStudentProposals.expiresAt,
      createdAt: masterStudentProposals.createdAt,
    })
    .from(masterStudentProposals)
    .innerJoin(users, eq(users.id, masterStudentProposals.initiatorUserId))
    .where(
      and(
        eq(masterStudentProposals.targetUserId, user.id),
        eq(masterStudentProposals.status, 'pending'),
      ),
    )
    .orderBy(desc(masterStudentProposals.createdAt))
  return rows.filter((r) => r.expiresAt.getTime() > Date.now())
})

export const listOutgoingProposals = createServerFn({
  method: 'GET',
}).handler(async () => {
  const { user } = await requireUser()
  const rows = await db
    .select({
      id: masterStudentProposals.id,
      kind: masterStudentProposals.kind,
      targetEmail: masterStudentProposals.targetEmail,
      status: masterStudentProposals.status,
      expiresAt: masterStudentProposals.expiresAt,
      createdAt: masterStudentProposals.createdAt,
    })
    .from(masterStudentProposals)
    .where(
      and(
        eq(masterStudentProposals.initiatorUserId, user.id),
        eq(masterStudentProposals.status, 'pending'),
      ),
    )
    .orderBy(desc(masterStudentProposals.createdAt))
  return rows
})

export const getProposalByToken = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ token: z.string().min(10) }))
  .handler(async ({ data }) => {
    const [proposal] = await db
      .select({
        targetEmail: masterStudentProposals.targetEmail,
        kind: masterStudentProposals.kind,
        status: masterStudentProposals.status,
        expiresAt: masterStudentProposals.expiresAt,
        initiatorName: users.name,
      })
      .from(masterStudentProposals)
      .innerJoin(users, eq(users.id, masterStudentProposals.initiatorUserId))
      .where(eq(masterStudentProposals.token, data.token))
      .limit(1)
    if (!proposal) return null
    return {
      ...proposal,
      isUsable:
        proposal.status === 'pending' &&
        proposal.kind === 'master_invite_new' &&
        proposal.expiresAt.getTime() > Date.now(),
    }
  })

export const listLinkedStudents = createServerFn({
  method: 'GET',
}).handler(async () => {
  const { user } = await requireRole('master')
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      currentBelt: users.currentBelt,
      stripes: users.stripes,
    })
    .from(masterStudent)
    .innerJoin(users, eq(users.id, masterStudent.studentId))
    .where(eq(masterStudent.masterId, user.id))
    .orderBy(users.name)
  return rows
})

export const getMyMaster = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { user } = await requireRole('student')
    const [row] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
      })
      .from(masterStudent)
      .innerJoin(users, eq(users.id, masterStudent.masterId))
      .where(eq(masterStudent.studentId, user.id))
      .limit(1)
    return row ?? null
  },
)

export const getCurrentSession = createServerFn({ method: 'GET' }).handler(
  async () => {
    const data = await getSession()
    if (!data) return null
    return {
      user: {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role,
        currentBelt: data.user.currentBelt,
        stripes: data.user.stripes,
      },
    }
  },
)

// Helper exposed to clients: counts pending inbox items so the nav can hint at them.
export const countPendingInbox = createServerFn({ method: 'GET' }).handler(
  async () => {
    const data = await getSession()
    if (!data) return 0
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(masterStudentProposals)
      .where(
        and(
          eq(masterStudentProposals.targetUserId, data.user.id),
          eq(masterStudentProposals.status, 'pending'),
        ),
      )
    return row?.n ?? 0
  },
)

// Re-exported helpers for tests / future code paths.
export const _internals = {
  ttlFromNow,
  tokenOrThrow,
}

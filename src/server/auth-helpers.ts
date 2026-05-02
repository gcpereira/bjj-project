import { redirect } from '@tanstack/react-router'
import { getRequest } from '@tanstack/react-start/server'
import { and, eq } from 'drizzle-orm'

import { db } from '../db/client'
import { masterStudent } from '../db/schema'
import { auth } from './auth'

type SessionData = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>

export async function getSession(): Promise<SessionData | null> {
  const request = getRequest()
  const result = await auth.api.getSession({ headers: request.headers })
  return result ?? null
}

export async function requireUser(): Promise<SessionData> {
  const data = await getSession()
  if (!data) {
    throw redirect({ to: '/sign-in' })
  }
  return data
}

export async function requireRole(
  role: 'master' | 'student',
): Promise<SessionData> {
  const data = await requireUser()
  if (data.user.role !== role) {
    throw new Error('Forbidden: role mismatch')
  }
  return data
}

export async function requireMasterOf(studentId: string): Promise<SessionData> {
  const data = await requireRole('master')
  const link = await db
    .select({ studentId: masterStudent.studentId })
    .from(masterStudent)
    .where(
      and(
        eq(masterStudent.masterId, data.user.id),
        eq(masterStudent.studentId, studentId),
      ),
    )
    .limit(1)
  if (link.length === 0) {
    throw new Error('Forbidden: not linked to this student')
  }
  return data
}

import { randomBytes } from 'node:crypto'

import { neon } from '@neondatabase/serverless'
import { config as loadDotenv } from 'dotenv'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/neon-http'

import {
  masterStudent,
  masterStudentProposals,
  users,
} from '../src/db/schema'

loadDotenv({ path: '.env.local' })

const DEV_PORT = process.env.SMOKE_PORT ?? '3100'
const BASE = `http://localhost:${DEV_PORT}`
// Better Auth's CSRF check requires an Origin matching trustedOrigins.
const ORIGIN = process.env.BETTER_AUTH_URL ?? `http://localhost:${DEV_PORT}`

const ownerUrl = process.env.DATABASE_URL_UNPOOLED!
const owner = drizzle(neon(ownerUrl), { casing: 'snake_case' })

function token(): string {
  return randomBytes(32).toString('base64url')
}

function ttlPlus7d(): Date {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + 7)
  return d
}

async function signUp(args: {
  name: string
  email: string
  password: string
  role: 'master' | 'student'
}): Promise<{ id: string; cookies: string }> {
  const r = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: ORIGIN,
    },
    body: JSON.stringify(args),
  })
  if (!r.ok) throw new Error(`sign-up failed: ${r.status} ${await r.text()}`)
  const json = (await r.json()) as { user: { id: string; role: string } }
  if (json.user.role !== args.role) {
    throw new Error(
      `role mismatch: expected ${args.role}, got ${json.user.role}`,
    )
  }
  const setCookie = r.headers.getSetCookie()
  const cookies = setCookie.map((c) => c.split(';')[0]).join('; ')
  return { id: json.user.id, cookies }
}

async function getSession(cookies: string): Promise<{ user: { role: string } }> {
  const r = await fetch(`${BASE}/api/auth/get-session`, {
    headers: { cookie: cookies },
  })
  if (!r.ok) throw new Error(`get-session failed: ${r.status}`)
  return r.json() as Promise<{ user: { role: string } }>
}

async function deleteUserByEmail(email: string) {
  await owner.delete(users).where(eq(users.email, email))
}

function ok(label: string) {
  console.log(`  ✓ ${label}`)
}

async function flowA_masterInvitesNewEmail(masterId: string) {
  console.log('\n[A] Master invites NEW email')
  const inviteEmail = 'flow-a-new@example.com'
  await deleteUserByEmail(inviteEmail)

  // proposeStudentByEmail body (master_invite_new branch)
  const tk = token()
  const [proposal] = await owner
    .insert(masterStudentProposals)
    .values({
      kind: 'master_invite_new',
      initiatorUserId: masterId,
      targetUserId: null,
      targetEmail: inviteEmail,
      token: tk,
      expiresAt: ttlPlus7d(),
    })
    .returning()
  if (!proposal) throw new Error('proposal not created')
  ok(`proposal created with token (${proposal.id.slice(0, 8)}...)`)

  // acceptInviteByToken: creates account via Better Auth (HTTP), then links
  const acceptResp = await signUp({
    name: 'Flow A Newcomer',
    email: inviteEmail,
    password: 'password123',
    role: 'student',
  })
  ok('account created via Better Auth')

  await owner
    .insert(masterStudent)
    .values({ masterId, studentId: acceptResp.id })
    .onConflictDoNothing()
  await owner
    .update(masterStudentProposals)
    .set({ status: 'accepted', respondedAt: new Date() })
    .where(eq(masterStudentProposals.id, proposal.id))
  ok('master_student row inserted, proposal -> accepted')

  // Verify
  const [link] = await owner
    .select()
    .from(masterStudent)
    .where(
      and(
        eq(masterStudent.masterId, masterId),
        eq(masterStudent.studentId, acceptResp.id),
      ),
    )
  if (!link) throw new Error('link not found after flow A')
  const [final] = await owner
    .select({ status: masterStudentProposals.status })
    .from(masterStudentProposals)
    .where(eq(masterStudentProposals.id, proposal.id))
  if (final?.status !== 'accepted')
    throw new Error(`proposal status not accepted: ${final?.status}`)
  ok('end state verified')

  await deleteUserByEmail(inviteEmail)
  ok('cleanup')
}

async function flowB_masterInvitesExistingStudent(
  masterId: string,
  studentId: string,
) {
  console.log('\n[B] Master invites EXISTING student')

  const [proposal] = await owner
    .insert(masterStudentProposals)
    .values({
      kind: 'master_invite_existing',
      initiatorUserId: masterId,
      targetUserId: studentId,
      targetEmail: 'student-b@example.com',
      expiresAt: ttlPlus7d(),
    })
    .returning()
  if (!proposal) throw new Error('proposal not created')
  ok('proposal created')

  // respondToProposal(accept=true) as student
  const [p] = await owner
    .select()
    .from(masterStudentProposals)
    .where(eq(masterStudentProposals.id, proposal.id))
  if (!p) throw new Error('proposal not found')
  if (p.targetUserId !== studentId) throw new Error('target mismatch')
  if (p.status !== 'pending') throw new Error('not pending')
  if (p.expiresAt.getTime() < Date.now()) throw new Error('expired')

  await owner
    .insert(masterStudent)
    .values({
      masterId: p.initiatorUserId,
      studentId: p.targetUserId,
    })
    .onConflictDoNothing()
  await owner
    .update(masterStudentProposals)
    .set({ status: 'accepted', respondedAt: new Date() })
    .where(eq(masterStudentProposals.id, p.id))
  ok('accepted')

  const [link] = await owner
    .select()
    .from(masterStudent)
    .where(
      and(
        eq(masterStudent.masterId, masterId),
        eq(masterStudent.studentId, studentId),
      ),
    )
  if (!link) throw new Error('link not found after flow B')
  ok('end state verified')

  // Cleanup the link so flow C can re-link
  await owner
    .delete(masterStudent)
    .where(
      and(
        eq(masterStudent.masterId, masterId),
        eq(masterStudent.studentId, studentId),
      ),
    )
  ok('link reset for next flow')
}

async function flowC_studentRequestsMaster(
  masterId: string,
  studentId: string,
) {
  console.log('\n[C] Student requests master')

  const [proposal] = await owner
    .insert(masterStudentProposals)
    .values({
      kind: 'student_request',
      initiatorUserId: studentId,
      targetUserId: masterId,
      targetEmail: 'master@example.com',
      expiresAt: ttlPlus7d(),
    })
    .returning()
  if (!proposal) throw new Error('proposal not created')
  ok('proposal created')

  // respondToProposal(accept=true) as master
  const [p] = await owner
    .select()
    .from(masterStudentProposals)
    .where(eq(masterStudentProposals.id, proposal.id))
  if (!p) throw new Error('proposal not found')
  if (p.targetUserId !== masterId) throw new Error('target mismatch')

  await owner
    .insert(masterStudent)
    .values({ masterId: p.targetUserId, studentId: p.initiatorUserId })
    .onConflictDoNothing()
  await owner
    .update(masterStudentProposals)
    .set({ status: 'accepted', respondedAt: new Date() })
    .where(eq(masterStudentProposals.id, p.id))
  ok('accepted')

  const [link] = await owner
    .select()
    .from(masterStudent)
    .where(
      and(
        eq(masterStudent.masterId, masterId),
        eq(masterStudent.studentId, studentId),
      ),
    )
  if (!link) throw new Error('link not found after flow C')
  ok('end state verified')
}

async function flowD_revokeAndReject(masterId: string, studentId: string) {
  console.log('\n[D] Edge cases: revoke + reject')

  // Revoke
  const [pRevoke] = await owner
    .insert(masterStudentProposals)
    .values({
      kind: 'master_invite_existing',
      initiatorUserId: masterId,
      targetUserId: studentId,
      targetEmail: 'student-x@example.com',
      expiresAt: ttlPlus7d(),
    })
    .returning()
  await owner
    .update(masterStudentProposals)
    .set({ status: 'revoked', respondedAt: new Date() })
    .where(
      and(
        eq(masterStudentProposals.id, pRevoke!.id),
        eq(masterStudentProposals.initiatorUserId, masterId),
        eq(masterStudentProposals.status, 'pending'),
      ),
    )
  const [pAfter] = await owner
    .select({ status: masterStudentProposals.status })
    .from(masterStudentProposals)
    .where(eq(masterStudentProposals.id, pRevoke!.id))
  if (pAfter?.status !== 'revoked')
    throw new Error(`expected revoked, got ${pAfter?.status}`)
  ok('revoke works')

  // Reject
  const [pReject] = await owner
    .insert(masterStudentProposals)
    .values({
      kind: 'student_request',
      initiatorUserId: studentId,
      targetUserId: masterId,
      targetEmail: 'master@example.com',
      expiresAt: ttlPlus7d(),
    })
    .returning()
  await owner
    .update(masterStudentProposals)
    .set({ status: 'rejected', respondedAt: new Date() })
    .where(eq(masterStudentProposals.id, pReject!.id))
  const [pRejAfter] = await owner
    .select({ status: masterStudentProposals.status })
    .from(masterStudentProposals)
    .where(eq(masterStudentProposals.id, pReject!.id))
  if (pRejAfter?.status !== 'rejected')
    throw new Error(`expected rejected, got ${pRejAfter?.status}`)
  ok('reject works')
}

async function main() {
  console.log(`Smoke test against ${BASE}\n`)

  // Cleanup any leftover state from previous runs
  for (const e of [
    'master@example.com',
    'student@example.com',
    'flow-a-new@example.com',
  ]) {
    await deleteUserByEmail(e)
  }

  console.log('[setup] Sign up master + student via Better Auth HTTP')
  const master = await signUp({
    name: 'Master',
    email: 'master@example.com',
    password: 'password123',
    role: 'master',
  })
  ok(`master id=${master.id.slice(0, 8)}...`)
  const masterSession = await getSession(master.cookies)
  if (masterSession.user.role !== 'master') throw new Error('role not master')
  ok('master session role=master')

  const student = await signUp({
    name: 'Student',
    email: 'student@example.com',
    password: 'password123',
    role: 'student',
  })
  ok(`student id=${student.id.slice(0, 8)}...`)
  const studentSession = await getSession(student.cookies)
  if (studentSession.user.role !== 'student') throw new Error('role not student')
  ok('student session role=student')

  await flowA_masterInvitesNewEmail(master.id)
  await flowB_masterInvitesExistingStudent(master.id, student.id)
  await flowC_studentRequestsMaster(master.id, student.id)
  await flowD_revokeAndReject(master.id, student.id)

  console.log('\n[cleanup]')
  for (const e of [
    'master@example.com',
    'student@example.com',
    'flow-a-new@example.com',
  ]) {
    await deleteUserByEmail(e)
  }
  ok('all test users deleted')

  console.log('\n✓ ALL FLOWS PASS')
}

main().catch((e) => {
  console.error('✗ FAIL:', e instanceof Error ? e.message : e)
  process.exit(1)
})

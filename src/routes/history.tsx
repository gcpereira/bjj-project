import { Link, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'
import { z } from 'zod'

import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { PageHeader, Shell } from '../components/ui/Shell'
import { BELT_DOT_CLASS } from '../lib/belts'
import { addComment, deleteComment } from '../server/milestones'
import { getCurrentSession, listLinkedStudents } from '../server/proposals'
import { getTrainingHistory } from '../server/training'

function formatDatePt(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

type HistoryData = Awaited<ReturnType<typeof getTrainingHistory>>
type SessionRow = HistoryData['sessions'][number]
type RoleHistoryRow = SessionRow['roles'][number]
type CommentRow = SessionRow['comments'][number]

export const Route = createFileRoute('/history')({
  validateSearch: z.object({ student: z.string().uuid().optional() }),
  loaderDeps: ({ search }) => ({ studentId: search.student }),
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async ({ deps }) => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
    const isMaster = session.user.role === 'master'

    const [historyData, linkedStudents] = await Promise.all([
      getTrainingHistory({ data: { studentId: deps.studentId } }),
      isMaster ? listLinkedStudents() : Promise.resolve(null),
    ])

    return {
      session,
      isMaster,
      studentId: deps.studentId ?? null,
      historyData,
      linkedStudents,
    }
  },
  component: HistoryPage,
})

function HistoryPage() {
  const { session, isMaster, studentId, historyData, linkedStudents } =
    Route.useLoaderData()
  const navigate = useNavigate()
  const loadMoreFn = useServerFn(getTrainingHistory)
  const comment = useServerFn(addComment)
  const removeComment = useServerFn(deleteComment)

  const [extraSessions, setExtraSessions] = useState<SessionRow[]>([])
  const [cursor, setCursor] = useState<string | null>(historyData.nextCursor)
  const [loadingMore, setLoadingMore] = useState(false)

  const selectedStudent = linkedStudents?.find((s) => s.id === studentId)
  const allSessions = [...historyData.sessions, ...extraSessions]

  async function handleLoadMore() {
    if (!cursor) return
    setLoadingMore(true)
    try {
      const result = await loadMoreFn({
        data: { studentId: studentId ?? undefined, cursor },
      })
      setExtraSessions((prev) => [...prev, ...result.sessions])
      setCursor(result.nextCursor)
    } finally {
      setLoadingMore(false)
    }
  }

  async function handleComment(
    entityType: 'session' | 'role',
    entityId: string,
    content: string,
  ) {
    await comment({ data: { entityType, entityId, content } })
    window.location.reload()
  }

  async function handleDeleteComment(id: string) {
    await removeComment({ data: { id } })
    window.location.reload()
  }

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow={isMaster ? 'Mestre' : 'Aluno'}
          title="Histórico"
          description={
            isMaster && selectedStudent
              ? `Treinos de ${selectedStudent.name}`
              : isMaster
                ? 'Selecione um aluno para ver o histórico.'
                : 'Suas sessões de treino anteriores.'
          }
          back={{ to: '/' }}
          actions={
            isMaster && selectedStudent ? (
              <Link
                to="/milestones"
                search={{ student: selectedStudent.id }}
                className="text-xs text-[color:var(--color-accent)] hover:underline"
              >
                metas de {selectedStudent.name} →
              </Link>
            ) : undefined
          }
        />

        {/* Master: student picker */}
        {isMaster && linkedStudents ? (
          <section className="space-y-2">
            <p className="label-eyebrow">Aluno</p>
            {linkedStudents.length === 0 ? (
              <Card>
                <p className="text-sm text-[color:var(--color-text-muted)]">
                  Nenhum aluno vinculado ainda.
                </p>
              </Card>
            ) : (
              <div className="flex flex-wrap gap-2">
                {linkedStudents.map((s) => {
                  const selected = s.id === studentId
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        void navigate({
                          to: '/history',
                          search: { student: s.id },
                        })
                      }
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors focus-ring ${
                        selected
                          ? 'border-[color:var(--color-accent)] bg-[color:var(--color-accent-subtle)] text-[color:var(--color-text)]'
                          : 'border-[color:var(--color-border)] text-[color:var(--color-text-muted)] hover:border-[color:var(--color-border-strong)] hover:text-[color:var(--color-text)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-2.5 w-2.5 rounded-full ${BELT_DOT_CLASS[s.currentBelt]}`}
                      />
                      {s.name}
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        ) : null}

        {/* Empty state */}
        {allSessions.length === 0 && (!isMaster || studentId) ? (
          <Card>
            <p className="py-2 text-center text-sm text-[color:var(--color-text-muted)]">
              Nenhuma sessão registrada ainda.
            </p>
          </Card>
        ) : null}

        {/* Session list */}
        {allSessions.length > 0 ? (
          <ul className="space-y-4">
            {allSessions.map((s) => (
              <li key={s.id}>
                <SessionCard
                  session={s}
                  isMaster={isMaster}
                  currentUserId={session.user.id}
                  onComment={handleComment}
                  onDeleteComment={handleDeleteComment}
                />
              </li>
            ))}
          </ul>
        ) : null}

        {/* Load more */}
        {cursor ? (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleLoadMore()}
              disabled={loadingMore}
            >
              {loadingMore ? 'Carregando…' : 'Carregar mais'}
            </Button>
          </div>
        ) : null}
      </div>
    </Shell>
  )
}

function SessionCard({
  session,
  isMaster,
  currentUserId,
  onComment,
  onDeleteComment,
}: {
  session: SessionRow
  isMaster: boolean
  currentUserId: string
  onComment: (
    entityType: 'session' | 'role',
    entityId: string,
    content: string,
  ) => Promise<void>
  onDeleteComment: (id: string) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [commentPending, setCommentPending] = useState(false)

  const wins = session.roles.filter((r) => r.result === 'won').length
  const losses = session.roles.filter((r) => r.result === 'lost').length
  const draws = session.roles.filter((r) => r.result === 'draw').length

  return (
    <Card>
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{formatDatePt(session.date)}</p>
              <span className="rounded-full bg-[color:var(--color-surface-2)] px-2 py-0.5 text-xs text-[color:var(--color-text-muted)]">
                {session.type === 'class' ? 'Aula' : 'Open mat'}
              </span>
              {session.academyName ? (
                <span className="text-sm text-[color:var(--color-text-muted)]">
                  {session.academyName}
                </span>
              ) : null}
            </div>
            {session.notes ? (
              <p className="text-xs italic text-[color:var(--color-text-muted)]">
                {session.notes}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 text-xs text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)]"
          >
            {expanded ? 'recolher' : 'expandir'}
          </button>
        </div>

        {/* Stats bar */}
        <p className="text-xs text-[color:var(--color-text-muted)]">
          {session.roles.length}{' '}
          {session.roles.length === 1 ? 'rola' : 'rolas'}
          {session.roles.length > 0 ? (
            <>
              {' · '}
              <span className="text-emerald-300">{wins}W</span>{' '}
              <span className="text-rose-300">{losses}L</span>{' '}
              <span className="text-neutral-300">{draws}E</span>
            </>
          ) : null}
          {session.taught.length > 0 ? (
            <>
              {' · '}
              {session.taught.length}{' '}
              {session.taught.length === 1 ? 'técnica' : 'técnicas'}
            </>
          ) : null}
        </p>

        {/* Expanded content */}
        {expanded ? (
          <div className="space-y-4 border-t border-[color:var(--color-border)] pt-3">
            {/* Roles */}
            {session.roles.length > 0 ? (
              <div className="space-y-3">
                <p className="label-eyebrow">Rolas · {session.roles.length}</p>
                <ul className="space-y-3">
                  {session.roles.map((r) => (
                    <li key={r.id}>
                      <RoleRow
                        role={r}
                        isMaster={isMaster}
                        currentUserId={currentUserId}
                        onComment={(content) =>
                          onComment('role', r.id, content)
                        }
                        onDeleteComment={onDeleteComment}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Taught techniques */}
            {session.taught.length > 0 ? (
              <div className="space-y-2">
                <p className="label-eyebrow">
                  O que foi passado · {session.taught.length}
                </p>
                <ul className="space-y-1.5">
                  {session.taught.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="rounded-full bg-[color:var(--color-surface-2)] px-2 py-0.5 text-xs text-[color:var(--color-text-muted)]">
                        {t.techniqueKind === 'submission'
                          ? 'Finalização'
                          : 'Técnica'}
                      </span>
                      <span className="font-medium">{t.techniqueName}</span>
                      {t.positionName ? (
                        <span className="text-[color:var(--color-text-muted)]">
                          · {t.positionName}
                          {t.positionSide === 'top'
                            ? ' (cima)'
                            : t.positionSide === 'bottom'
                              ? ' (baixo)'
                              : ''}
                        </span>
                      ) : null}
                      {t.notes ? (
                        <span className="text-xs italic text-[color:var(--color-text-subtle)]">
                          {t.notes}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Session comments */}
        {session.comments.length > 0 ? (
          <div className="space-y-2 border-t border-[color:var(--color-border)] pt-3">
            <p className="label-eyebrow">Comentários do mestre</p>
            {session.comments.map((c) => (
              <CommentItem
                key={c.id}
                comment={c}
                currentUserId={currentUserId}
                onDelete={onDeleteComment}
              />
            ))}
          </div>
        ) : null}

        {/* Session comment input (master only) */}
        {isMaster ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!commentText.trim()) return
              setCommentPending(true)
              try {
                await onComment('session', session.id, commentText.trim())
                setCommentText('')
              } finally {
                setCommentPending(false)
              }
            }}
            className={`flex gap-2 ${session.comments.length === 0 ? 'border-t border-[color:var(--color-border)] pt-3' : ''}`}
          >
            <input
              type="text"
              placeholder="Comentar na sessão…"
              maxLength={2000}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1.5 text-sm text-[color:var(--color-text)] placeholder-[color:var(--color-text-subtle)] focus-ring"
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={commentPending || !commentText.trim()}
            >
              {commentPending ? '…' : 'Comentar'}
            </Button>
          </form>
        ) : null}
      </div>
    </Card>
  )
}

function RoleRow({
  role,
  isMaster,
  currentUserId,
  onComment,
  onDeleteComment,
}: {
  role: RoleHistoryRow
  isMaster: boolean
  currentUserId: string
  onComment: (content: string) => Promise<void>
  onDeleteComment: (id: string) => Promise<void>
}) {
  const [commentText, setCommentText] = useState('')
  const [commentPending, setCommentPending] = useState(false)

  const RESULT_BADGE: Record<string, string> = {
    won: 'bg-emerald-500/15 text-emerald-300',
    lost: 'bg-rose-500/15 text-rose-300',
    draw: 'bg-neutral-500/15 text-neutral-400',
  }
  const RESULT_LABEL: Record<string, string> = {
    won: 'Vitória',
    lost: 'Derrota',
    draw: 'Empate',
  }

  return (
    <div className="space-y-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${RESULT_BADGE[role.result]}`}
        >
          {RESULT_LABEL[role.result]}
        </span>
        {role.endPositionName ? (
          <span className="text-sm">
            {role.endPositionName}
            {role.endPositionSide === 'top'
              ? ' (cima)'
              : role.endPositionSide === 'bottom'
                ? ' (baixo)'
                : ''}
          </span>
        ) : null}
        {role.submissionName ? (
          <span className="text-sm text-[color:var(--color-text-muted)]">
            · {role.submissionName}
          </span>
        ) : null}
      </div>
      {role.partnerDescription ? (
        <p className="text-xs text-[color:var(--color-text-muted)]">
          Parceiro: {role.partnerDescription}
        </p>
      ) : null}
      {role.notes ? (
        <p className="text-xs italic text-[color:var(--color-text-muted)]">
          {role.notes}
        </p>
      ) : null}

      {/* Role comments */}
      {role.comments.length > 0 ? (
        <div className="space-y-1.5 border-t border-[color:var(--color-border)] pt-2">
          {role.comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              currentUserId={currentUserId}
              onDelete={onDeleteComment}
            />
          ))}
        </div>
      ) : null}

      {/* Role comment input (master only) */}
      {isMaster ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!commentText.trim()) return
            setCommentPending(true)
            try {
              await onComment(commentText.trim())
              setCommentText('')
            } finally {
              setCommentPending(false)
            }
          }}
          className={`flex gap-2 ${role.comments.length === 0 ? 'border-t border-[color:var(--color-border)] pt-2' : ''}`}
        >
          <input
            type="text"
            placeholder="Comentar na rola…"
            maxLength={2000}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs text-[color:var(--color-text)] placeholder-[color:var(--color-text-subtle)] focus-ring"
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={commentPending || !commentText.trim()}
          >
            {commentPending ? '…' : 'Comentar'}
          </Button>
        </form>
      ) : null}
    </div>
  )
}

function CommentItem({
  comment,
  currentUserId,
  onDelete,
}: {
  comment: CommentRow
  currentUserId: string
  onDelete: (id: string) => Promise<void>
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-semibold text-[color:var(--color-text-muted)]">
          {comment.authorName}
        </p>
        <p className="text-sm">{comment.content}</p>
      </div>
      {comment.authorId === currentUserId ? (
        <button
          type="button"
          onClick={() => void onDelete(comment.id)}
          className="shrink-0 text-xs text-[color:var(--color-text-subtle)] hover:text-[color:var(--color-danger)]"
        >
          apagar
        </button>
      ) : null}
    </div>
  )
}

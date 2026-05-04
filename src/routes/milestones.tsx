import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'
import { z } from 'zod'

import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, Select, TextArea, TextInput } from '../components/ui/Input'
import { PageHeader, Shell } from '../components/ui/Shell'
import { BELT_DOT_CLASS } from '../lib/belts'
import {
  addComment,
  createMilestone,
  deleteMilestone,
  deleteComment,
  listMilestones,
  updateMilestone,
} from '../server/milestones'
import { getCurrentSession, listLinkedStudents } from '../server/proposals'
import { listPositionsOrdered, listAllTechniques } from '../server/training'

type MilestoneStatus = 'active' | 'achieved' | 'dropped'

const STATUS_LABELS: Record<MilestoneStatus, string> = {
  active: 'Ativa',
  achieved: 'Alcançada',
  dropped: 'Abandonada',
}

const STATUS_BADGE: Record<MilestoneStatus, string> = {
  active: 'bg-sky-500/15 text-sky-300',
  achieved: 'bg-emerald-500/15 text-emerald-300',
  dropped: 'bg-neutral-500/15 text-neutral-400',
}

function formatDatePt(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export const Route = createFileRoute('/milestones')({
  validateSearch: z.object({
    student: z.string().uuid().optional(),
  }),
  loaderDeps: ({ search }) => ({ studentId: search.student }),
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async ({ deps }) => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })

    const isMaster = session.user.role === 'master'
    const studentId = isMaster ? (deps.studentId ?? null) : session.user.id

    const [items, linkedStudents, allPositions, allTechniques] =
      await Promise.all([
        listMilestones({ data: { studentId: studentId ?? undefined } }),
        isMaster ? listLinkedStudents() : Promise.resolve(null),
        listPositionsOrdered(),
        listAllTechniques(),
      ])

    return {
      session,
      isMaster,
      studentId,
      items,
      linkedStudents,
      allPositions,
      allTechniques,
    }
  },
  component: MilestonesPage,
})

function MilestonesPage() {
  const {
    session,
    isMaster,
    studentId,
    items,
    linkedStudents,
    allPositions,
    allTechniques,
  } = Route.useLoaderData()

  const navigate = useNavigate()
  const create = useServerFn(createMilestone)
  const update = useServerFn(updateMilestone)
  const remove = useServerFn(deleteMilestone)
  const comment = useServerFn(addComment)
  const removeComment = useServerFn(deleteComment)

  const selectedStudent = linkedStudents?.find((s) => s.id === studentId)

  const active = items.filter((m) => m.status === 'active')
  const archived = items.filter((m) => m.status !== 'active')

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow={isMaster ? 'Mestre' : 'Aluno'}
          title="Metas"
          description={
            isMaster && selectedStudent
              ? `Metas de ${selectedStudent.name}`
              : isMaster
                ? 'Selecione um aluno para ver as metas.'
                : 'Suas metas de treino.'
          }
          back={{ to: '/' }}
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
                          to: '/milestones',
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

        {/* Content: only show when student is determined */}
        {(studentId || !isMaster) ? (
          <>
            {/* Create form */}
            <MilestoneForm
              isMaster={isMaster}
              studentId={studentId}
              allPositions={allPositions}
              allTechniques={allTechniques}
              onSave={async (input) => {
                await create({ data: input })
                window.location.reload()
              }}
            />

            {/* Active */}
            <section className="space-y-3">
              <p className="label-eyebrow">
                Ativas · {active.length}
              </p>
              {active.length === 0 ? (
                <Card>
                  <p className="text-sm text-[color:var(--color-text-muted)]">
                    Nenhuma meta ativa. Crie uma acima.
                  </p>
                </Card>
              ) : (
                <ul className="space-y-3">
                  {active.map((m) => (
                    <li key={m.id}>
                      <MilestoneCard
                        milestone={m}
                        isMaster={isMaster}
                        currentUserId={session.user.id}
                        allPositions={allPositions}
                        allTechniques={allTechniques}
                        onUpdate={async (input) => {
                          await update({ data: input })
                          window.location.reload()
                        }}
                        onDelete={async () => {
                          await remove({ data: { id: m.id } })
                          window.location.reload()
                        }}
                        onComment={async (content) => {
                          await comment({
                            data: {
                              entityType: 'milestone',
                              entityId: m.id,
                              content,
                            },
                          })
                          window.location.reload()
                        }}
                        onDeleteComment={async (commentId) => {
                          await removeComment({ data: { id: commentId } })
                          window.location.reload()
                        }}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Archived */}
            {archived.length > 0 ? (
              <ArchivedSection
                milestones={archived}
                isMaster={isMaster}
                currentUserId={session.user.id}
                allPositions={allPositions}
                allTechniques={allTechniques}
                onUpdate={async (input) => {
                  await update({ data: input })
                  window.location.reload()
                }}
                onDelete={async (id) => {
                  await remove({ data: { id } })
                  window.location.reload()
                }}
                onComment={async (entityId, content) => {
                  await comment({
                    data: { entityType: 'milestone', entityId, content },
                  })
                  window.location.reload()
                }}
                onDeleteComment={async (id) => {
                  await removeComment({ data: { id } })
                  window.location.reload()
                }}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </Shell>
  )
}

// ---------------------------------------------------------------------------
// MilestoneForm — create new milestone
// ---------------------------------------------------------------------------

type AnyPosition = { id: string; name: string; side: 'top' | 'bottom' | 'neutral' }
type AnyTechnique = { id: string; name: string; kind: 'submission' | 'technique' }

function MilestoneForm({
  isMaster,
  studentId,
  allPositions,
  allTechniques,
  onSave,
}: {
  isMaster: boolean
  studentId: string | null
  allPositions: ReadonlyArray<AnyPosition>
  allTechniques: ReadonlyArray<AnyTechnique>
  onSave: (input: {
    studentId?: string
    title: string
    description?: string
    targetDate?: string
    linkedPositionId?: string
    linkedTechniqueId?: string
  }) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [linkedPositionId, setLinkedPositionId] = useState('')
  const [linkedTechniqueId, setLinkedTechniqueId] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-xl border border-dashed border-[color:var(--color-border)] px-4 py-3 text-sm text-[color:var(--color-text-muted)] transition-colors hover:border-[color:var(--color-accent)] hover:text-[color:var(--color-text)]"
      >
        + Nova meta
      </button>
    )
  }

  return (
    <Card>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setError(null)
          setPending(true)
          try {
            await onSave({
              ...(isMaster && studentId ? { studentId } : {}),
              title,
              ...(description ? { description } : {}),
              ...(targetDate ? { targetDate } : {}),
              ...(linkedPositionId ? { linkedPositionId } : {}),
              ...(linkedTechniqueId ? { linkedTechniqueId } : {}),
            })
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err))
            setPending(false)
          }
        }}
        className="space-y-3"
      >
        <p className="label-eyebrow">Nova meta</p>
        <Field label="Título">
          <TextInput
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder='ex: "Passar a guarda de alguém mais pesado"'
          />
        </Field>
        <Field label="Descrição (opcional)">
          <TextArea
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field label="Data alvo (opcional)">
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-sm text-[color:var(--color-text)] focus-ring"
          />
        </Field>
        <Field label="Posição relacionada (opcional)">
          <Select
            value={linkedPositionId}
            onChange={(e) => {
              setLinkedPositionId(e.target.value)
              setLinkedTechniqueId('')
            }}
          >
            <option value="">— nenhuma —</option>
            {allPositions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.side === 'top' ? 'Top' : p.side === 'bottom' ? 'Bottom' : 'Neutro'})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Técnica relacionada (opcional)">
          <Select
            value={linkedTechniqueId}
            onChange={(e) => {
              setLinkedTechniqueId(e.target.value)
              setLinkedPositionId('')
            }}
          >
            <option value="">— nenhuma —</option>
            <optgroup label="Finalizações">
              {allTechniques
                .filter((t) => t.kind === 'submission')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Técnicas">
              {allTechniques
                .filter((t) => t.kind === 'technique')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </optgroup>
          </Select>
        </Field>
        {error ? (
          <p className="text-sm text-[color:var(--color-danger)]">{error}</p>
        ) : null}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setOpen(false)
              setTitle('')
              setDescription('')
              setTargetDate('')
              setLinkedPositionId('')
              setLinkedTechniqueId('')
              setError(null)
            }}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// MilestoneCard — single milestone with inline edit + comments
// ---------------------------------------------------------------------------

type MilestoneUpdateInput = {
  id: string
  title?: string
  description?: string | null
  targetDate?: string | null
  status?: MilestoneStatus
  linkedPositionId?: string | null
  linkedTechniqueId?: string | null
}

type MilestoneRow = {
  id: string
  status: MilestoneStatus
  title: string
  description: string | null
  targetDate: string | null
  linkedPositionId: string | null
  linkedPositionName: string | null
  linkedTechniqueId: string | null
  linkedTechniqueName: string | null
  linkedTechniqueKind: 'submission' | 'technique' | null
  createdAt: Date
  comments: Array<{
    id: string
    authorId: string
    authorName: string
    content: string
    createdAt: Date
  }>
}

function MilestoneCard({
  milestone: m,
  isMaster,
  currentUserId,
  allPositions,
  allTechniques,
  onUpdate,
  onDelete,
  onComment,
  onDeleteComment,
}: {
  milestone: MilestoneRow
  isMaster: boolean
  currentUserId: string
  allPositions: ReadonlyArray<AnyPosition>
  allTechniques: ReadonlyArray<AnyTechnique>
  onUpdate: (input: MilestoneUpdateInput) => Promise<void>
  onDelete: () => Promise<void>
  onComment: (content: string) => Promise<void>
  onDeleteComment: (id: string) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(m.title)
  const [description, setDescription] = useState(m.description ?? '')
  const [targetDate, setTargetDate] = useState(m.targetDate ?? '')
  const [linkedPositionId, setLinkedPositionId] = useState(m.linkedPositionId ?? '')
  const [linkedTechniqueId, setLinkedTechniqueId] = useState(m.linkedTechniqueId ?? '')
  const [commentText, setCommentText] = useState('')
  const [pending, setPending] = useState(false)
  const [commentPending, setCommentPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleStatusChange(newStatus: MilestoneStatus) {
    await onUpdate({ id: m.id, status: newStatus })
  }

  return (
    <Card>
      <div className="space-y-3">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${STATUS_BADGE[m.status]}`}
              >
                {STATUS_LABELS[m.status]}
              </span>
              <span className="font-semibold">{m.title}</span>
            </div>
            {m.description ? (
              <p className="text-sm text-[color:var(--color-text-muted)]">
                {m.description}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3 text-xs text-[color:var(--color-text-subtle)]">
              {m.targetDate ? (
                <span>até {formatDatePt(m.targetDate)}</span>
              ) : null}
              {m.linkedPositionName ? (
                <span>📍 {m.linkedPositionName}</span>
              ) : null}
              {m.linkedTechniqueName ? (
                <span>
                  {m.linkedTechniqueKind === 'submission' ? '🥋' : '🔧'}{' '}
                  {m.linkedTechniqueName}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? 'fechar' : 'editar'}
            </Button>
          </div>
        </div>

        {/* Status buttons (not editing) */}
        {!editing && m.status === 'active' ? (
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleStatusChange('achieved')}
            >
              ✓ Alcançada
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleStatusChange('dropped')}
            >
              × Abandonar
            </Button>
          </div>
        ) : null}
        {!editing && m.status !== 'active' ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleStatusChange('active')}
          >
            ↩ Reativar
          </Button>
        ) : null}

        {/* Edit form */}
        {editing ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              setPending(true)
              try {
                await onUpdate({
                  id: m.id,
                  title,
                  description: description || null,
                  targetDate: targetDate || null,
                  linkedPositionId: linkedPositionId || null,
                  linkedTechniqueId: linkedTechniqueId || null,
                })
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err))
                setPending(false)
              }
            }}
            className="space-y-3 border-t border-[color:var(--color-border)] pt-3"
          >
            <Field label="Título">
              <TextInput
                type="text"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field label="Descrição">
              <TextArea
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <Field label="Data alvo">
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-sm text-[color:var(--color-text)] focus-ring"
              />
            </Field>
            <Field label="Posição relacionada">
              <Select
                value={linkedPositionId}
                onChange={(e) => {
                  setLinkedPositionId(e.target.value)
                  if (e.target.value) setLinkedTechniqueId('')
                }}
              >
                <option value="">— nenhuma —</option>
                {allPositions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (
                    {p.side === 'top'
                      ? 'Top'
                      : p.side === 'bottom'
                        ? 'Bottom'
                        : 'Neutro'}
                    )
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Técnica relacionada">
              <Select
                value={linkedTechniqueId}
                onChange={(e) => {
                  setLinkedTechniqueId(e.target.value)
                  if (e.target.value) setLinkedPositionId('')
                }}
              >
                <option value="">— nenhuma —</option>
                <optgroup label="Finalizações">
                  {allTechniques
                    .filter((t) => t.kind === 'submission')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Técnicas">
                  {allTechniques
                    .filter((t) => t.kind === 'technique')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
              </Select>
            </Field>
            {error ? (
              <p className="text-sm text-[color:var(--color-danger)]">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={pending}>
                {pending ? 'Salvando…' : 'Salvar'}
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={async () => {
                  if (!confirm('Apagar essa meta?')) return
                  await onDelete()
                }}
              >
                Apagar
              </Button>
            </div>
          </form>
        ) : null}

        {/* Comments */}
        {m.comments.length > 0 ? (
          <div className="space-y-2 border-t border-[color:var(--color-border)] pt-3">
            {m.comments.map((c) => (
              <div key={c.id} className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-[color:var(--color-text-muted)]">
                    {c.authorName}
                  </p>
                  <p className="text-sm">{c.content}</p>
                </div>
                {c.authorId === currentUserId ? (
                  <button
                    type="button"
                    onClick={() => void onDeleteComment(c.id)}
                    className="shrink-0 text-xs text-[color:var(--color-text-subtle)] hover:text-[color:var(--color-danger)]"
                  >
                    apagar
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {/* Comment input (master only) */}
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
            className="flex gap-2 border-t border-[color:var(--color-border)] pt-3"
          >
            <input
              type="text"
              placeholder="Comentar…"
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

// ---------------------------------------------------------------------------
// ArchivedSection — colapsável com milestones achieved/dropped
// ---------------------------------------------------------------------------

function ArchivedSection({
  milestones: items,
  isMaster,
  currentUserId,
  allPositions,
  allTechniques,
  onUpdate,
  onDelete,
  onComment,
  onDeleteComment,
}: {
  milestones: MilestoneRow[]
  isMaster: boolean
  currentUserId: string
  allPositions: ReadonlyArray<AnyPosition>
  allTechniques: ReadonlyArray<AnyTechnique>
  onUpdate: (input: MilestoneUpdateInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onComment: (entityId: string, content: string) => Promise<void>
  onDeleteComment: (id: string) => Promise<void>
}) {
  const [open, setOpen] = useState(false)

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="label-eyebrow">
          Histórico · {items.length}
        </p>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-xs text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)]"
        >
          {open ? 'recolher' : 'expandir'}
        </button>
      </div>
      {open ? (
        <ul className="space-y-3">
          {items.map((m) => (
            <li key={m.id}>
              <MilestoneCard
                milestone={m}
                isMaster={isMaster}
                currentUserId={currentUserId}
                allPositions={allPositions}
                allTechniques={allTechniques}
                onUpdate={onUpdate}
                onDelete={() => onDelete(m.id)}
                onComment={(content) => onComment(m.id, content)}
                onDeleteComment={onDeleteComment}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}


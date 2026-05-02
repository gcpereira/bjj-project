import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useMemo, useState } from 'react'
import { z } from 'zod'

import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, Select, TextArea, TextInput } from '../components/ui/Input'
import { PageHeader, Shell } from '../components/ui/Shell'
import { getCurrentSession } from '../server/proposals'
import {
  addSessionTechnique,
  deleteRole,
  deleteSessionTechnique,
  enrichRole,
  getTodayTraining,
  listAllTechniques,
  listLastAcademy,
  listPositionsOrdered,
  listSubmissionsForCategory,
  logRole,
  startTodaySession,
  updateSessionDetails,
} from '../server/training'

type Result = 'won' | 'lost' | 'draw'
type Category = 'choke' | 'armlock' | 'leglock' | 'other' | 'none'
type Side = 'top' | 'bottom' | 'neutral'
type SessionType = 'class' | 'open_mat'

const RESULTS: ReadonlyArray<{
  value: Result
  label: string
  className: string
}> = [
  {
    value: 'won',
    label: 'Vitória',
    className:
      'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
  },
  {
    value: 'draw',
    label: 'Empate',
    className:
      'border-neutral-500/40 bg-neutral-500/10 text-neutral-200 hover:bg-neutral-500/20',
  },
  {
    value: 'lost',
    label: 'Derrota',
    className:
      'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
  },
]

const CATEGORIES: ReadonlyArray<{ value: Category; label: string }> = [
  { value: 'choke', label: 'Estrangulamento' },
  { value: 'armlock', label: 'Chave de braço' },
  { value: 'leglock', label: 'Chave de perna' },
  { value: 'other', label: 'Outra' },
  { value: 'none', label: 'Nenhuma' },
]

const SIDE_LABELS: Record<Side, string> = {
  top: 'Top',
  bottom: 'Bottom',
  neutral: 'Neutro',
}

const SIDE_ORDER: ReadonlyArray<Side> = ['top', 'bottom', 'neutral']

function resultLabel(r: Result): string {
  return r === 'won' ? 'Vitória' : r === 'lost' ? 'Derrota' : 'Empate'
}

function resultBadge(r: Result): string {
  return r === 'won'
    ? 'bg-emerald-500/15 text-emerald-300'
    : r === 'lost'
      ? 'bg-rose-500/15 text-rose-300'
      : 'bg-neutral-500/15 text-neutral-300'
}

function categoryLabel(c: Category): string {
  return CATEGORIES.find((x) => x.value === c)?.label ?? c
}

function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function formatDatePt(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export const Route = createFileRoute('/log')({
  validateSearch: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  loaderDeps: ({ search }) => ({ date: search.date }),
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async ({ deps }) => {
    const date = deps.date ?? todayIso()
    const [today, lastAcademy, allPositions, allTechniques] = await Promise.all([
      getTodayTraining({ data: { date } }),
      listLastAcademy(),
      listPositionsOrdered(),
      listAllTechniques(),
    ])
    return { date, today, lastAcademy, allPositions, allTechniques }
  },
  component: LogPage,
})

function LogPage() {
  const { date, today, lastAcademy, allPositions, allTechniques } =
    Route.useLoaderData()
  const navigate = useNavigate()
  const start = useServerFn(startTodaySession)
  const log = useServerFn(logRole)
  const enrich = useServerFn(enrichRole)
  const remove = useServerFn(deleteRole)
  const updateDetails = useServerFn(updateSessionDetails)
  const addTaught = useServerFn(addSessionTechnique)
  const removeTaught = useServerFn(deleteSessionTechnique)

  const isToday = date === todayIso()
  const sessionId = today.session?.id

  const positionsBySide = useMemo(() => {
    const grouped: Record<Side, typeof allPositions> = {
      top: [],
      bottom: [],
      neutral: [],
    }
    for (const p of allPositions) grouped[p.side].push(p)
    return grouped
  }, [allPositions])

  return (
    <Shell>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Treino"
          title={isToday ? 'Hoje' : formatDatePt(date)}
          description={
            today.session
              ? `${today.session.academyName} · ${
                  today.session.type === 'class' ? 'Aula' : 'Open mat'
                }`
              : 'Nenhuma sessão registrada para essa data.'
          }
          back={{ to: '/' }}
        />

        {/* Date navigator */}
        <div className="flex items-center gap-2">
          <label className="label-eyebrow shrink-0">Data</label>
          <input
            type="date"
            value={date}
            max={todayIso()}
            onChange={(e) => {
              if (e.target.value)
                void navigate({ to: '/log', search: { date: e.target.value } })
            }}
            className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1.5 text-sm text-[color:var(--color-text)] focus-ring"
          />
          {!isToday ? (
            <button
              type="button"
              onClick={() => void navigate({ to: '/log', search: {} })}
              className="text-xs text-[color:var(--color-accent)] hover:underline"
            >
              voltar p/ hoje
            </button>
          ) : null}
        </div>

        {today.session ? (
          <Wizard
            positionsBySide={positionsBySide}
            onLog={async (input) => {
              await log({ data: { ...input, sessionId: sessionId! } })
              window.location.reload()
            }}
          />
        ) : (
          <SessionStarter
            defaultDate={date}
            defaultAcademy={lastAcademy ?? ''}
            onStart={async (input) => {
              await start({ data: input })
              if (input.date !== todayIso()) {
                await navigate({ to: '/log', search: { date: input.date } })
              }
              window.location.reload()
            }}
          />
        )}

        {sessionId ? (
          <TaughtList
            positions={allPositions}
            techniques={allTechniques}
            entries={today.taught}
            onAdd={async (input) => {
              await addTaught({ data: { ...input, sessionId } })
              window.location.reload()
            }}
            onDelete={async (id) => {
              await removeTaught({ data: { id } })
              window.location.reload()
            }}
          />
        ) : null}

        {sessionId ? (
          <RolesList
            sessionType={today.session!.type}
            sessionAcademy={today.session!.academyName}
            sessionNotes={today.session!.notes ?? null}
            roles={today.roles}
            onEnrich={async (input) => {
              await enrich({ data: input })
              window.location.reload()
            }}
            onDelete={async (id) => {
              await remove({ data: { id } })
              window.location.reload()
            }}
            onUpdateSession={async (input) => {
              await updateDetails({ data: { ...input, sessionId } })
              window.location.reload()
            }}
          />
        ) : null}
      </div>
    </Shell>
  )
}

// -- Session starter ---------------------------------------------------------

function SessionStarter({
  defaultDate,
  defaultAcademy,
  onStart,
}: {
  defaultDate: string
  defaultAcademy: string
  onStart: (input: {
    date: string
    academyName: string
    type: SessionType
  }) => Promise<void>
}) {
  const [date, setDate] = useState(defaultDate)
  const [academy, setAcademy] = useState(defaultAcademy)
  const [type, setType] = useState<SessionType>('class')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <Card>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setError(null)
          setPending(true)
          try {
            await onStart({ date, academyName: academy.trim(), type })
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err))
            setPending(false)
          }
        }}
        className="space-y-4"
      >
        <div className="space-y-1">
          <p className="label-eyebrow">Iniciar treino</p>
          <p className="text-sm text-[color:var(--color-text-muted)]">
            Bem rápido, depois é só logar rola.
          </p>
        </div>
        <Field label="Data">
          <input
            type="date"
            required
            max={todayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-sm text-[color:var(--color-text)] focus-ring"
          />
        </Field>
        <Field label="Academia">
          <TextInput
            type="text"
            required
            placeholder="Nome da academia"
            value={academy}
            onChange={(e) => setAcademy(e.target.value)}
          />
        </Field>
        <fieldset className="space-y-2">
          <legend className="label-eyebrow">Tipo</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['class', 'open_mat'] as const).map((t) => {
              const selected = type === t
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  aria-pressed={selected}
                  className={`rounded-lg border px-3 py-3 text-sm font-semibold transition-colors focus-ring ${
                    selected
                      ? 'border-[color:var(--color-accent)] bg-[color:var(--color-accent-subtle)] text-[color:var(--color-text)]'
                      : 'border-[color:var(--color-border)] text-[color:var(--color-text-muted)] hover:border-[color:var(--color-border-strong)] hover:text-[color:var(--color-text)]'
                  }`}
                >
                  {t === 'class' ? 'Aula' : 'Open mat'}
                </button>
              )
            })}
          </div>
        </fieldset>
        {error ? (
          <p className="text-sm text-[color:var(--color-danger)]">{error}</p>
        ) : null}
        <Button type="submit" disabled={pending} fullWidth>
          {pending ? 'Iniciando…' : 'Iniciar'}
        </Button>
      </form>
    </Card>
  )
}

// -- 3-tap wizard ------------------------------------------------------------

type WizardProps = {
  positionsBySide: Record<Side, Array<{ id: string; name: string; side: Side }>>
  onLog: (input: {
    result: Result
    endPositionId: string
    submissionCategory: Category
  }) => Promise<void>
}

function Wizard({ positionsBySide, onLog }: WizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [result, setResult] = useState<Result | null>(null)
  const [positionId, setPositionId] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setStep(1)
    setResult(null)
    setPositionId(null)
    setError(null)
  }

  return (
    <Card emphasis>
      <div className="space-y-4">
        <div className="flex items-baseline justify-between">
          <p className="label-eyebrow">Logar rola · {step}/3</p>
          {step !== 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="text-xs text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)]"
            >
              ← voltar
            </button>
          ) : null}
        </div>

        {step === 1 ? (
          <div className="space-y-2">
            <p className="text-lg font-semibold tracking-tight">
              Como terminou?
            </p>
            <div className="grid grid-cols-1 gap-2">
              {RESULTS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => {
                    setResult(r.value)
                    setStep(2)
                  }}
                  className={`rounded-lg border px-4 py-5 text-left text-base font-bold transition-colors focus-ring ${r.className}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-3">
            <p className="text-lg font-semibold tracking-tight">
              Posição final
            </p>
            <div className="space-y-4">
              {SIDE_ORDER.map((side) => {
                const items = positionsBySide[side]
                if (!items.length) return null
                return (
                  <div key={side} className="space-y-2">
                    <p className="label-eyebrow">{SIDE_LABELS[side]}</p>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {items.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setPositionId(p.id)
                            setStep(3)
                          }}
                          className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2.5 text-left text-sm transition-colors hover:border-[color:var(--color-accent)] hover:bg-[color:var(--color-surface-2)] focus-ring"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-2">
            <p className="text-lg font-semibold tracking-tight">
              Tentou finalização?
            </p>
            <div className="grid grid-cols-1 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  disabled={pending}
                  onClick={async () => {
                    if (!result || !positionId) return
                    setError(null)
                    setPending(true)
                    try {
                      await onLog({
                        result,
                        endPositionId: positionId,
                        submissionCategory: c.value,
                      })
                      reset()
                    } catch (err) {
                      setError(
                        err instanceof Error ? err.message : String(err),
                      )
                      setPending(false)
                    }
                  }}
                  className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-4 text-left text-base font-semibold transition-colors hover:border-[color:var(--color-accent)] hover:bg-[color:var(--color-surface-2)] focus-ring disabled:opacity-50"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-[color:var(--color-danger)]">{error}</p>
        ) : null}
      </div>
    </Card>
  )
}

// -- Roles list with enrichment ---------------------------------------------

type RoleRow = {
  id: string
  result: Result
  endPositionId: string
  endPositionName: string
  endPositionSide: Side
  submissionCategory: Category
  submissionId: string | null
  submissionName: string | null
  partnerDescription: string | null
  notes: string | null
  createdAt: Date
}

type RolesListProps = {
  sessionType: SessionType
  sessionAcademy: string
  sessionNotes: string | null
  roles: ReadonlyArray<RoleRow>
  onEnrich: (input: {
    id: string
    submissionId?: string | null
    partnerDescription?: string | null
    notes?: string | null
  }) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onUpdateSession: (input: {
    academyName?: string
    type?: SessionType
    notes?: string | null
  }) => Promise<void>
}

function RolesList({
  sessionType,
  sessionAcademy,
  sessionNotes,
  roles,
  onEnrich,
  onDelete,
  onUpdateSession,
}: RolesListProps) {
  const [editingSession, setEditingSession] = useState(false)
  const [academy, setAcademy] = useState(sessionAcademy)
  const [type, setType] = useState<SessionType>(sessionType)
  const [notes, setNotes] = useState(sessionNotes ?? '')

  const stats = useMemo(() => {
    const won = roles.filter((r) => r.result === 'won').length
    const lost = roles.filter((r) => r.result === 'lost').length
    const draw = roles.filter((r) => r.result === 'draw').length
    return { won, lost, draw, total: roles.length }
  }, [roles])

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="label-eyebrow">
          Rolas de hoje · {stats.total} ({stats.won}W {stats.lost}L {stats.draw}E)
        </p>
        <button
          type="button"
          onClick={() => setEditingSession((v) => !v)}
          className="text-xs text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)]"
        >
          {editingSession ? 'fechar' : 'editar sessão'}
        </button>
      </div>

      {editingSession ? (
        <Card>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              await onUpdateSession({
                academyName: academy.trim(),
                type,
                notes: notes.trim() ? notes.trim() : null,
              })
            }}
            className="space-y-3"
          >
            <Field label="Academia">
              <TextInput
                type="text"
                required
                value={academy}
                onChange={(e) => setAcademy(e.target.value)}
              />
            </Field>
            <Field label="Tipo">
              <Select
                value={type}
                onChange={(e) => setType(e.target.value as SessionType)}
              >
                <option value="class">Aula</option>
                <option value="open_mat">Open mat</option>
              </Select>
            </Field>
            <Field label="Anotações da sessão (opcional)">
              <TextArea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
            <Button type="submit" size="sm">
              Salvar
            </Button>
          </form>
        </Card>
      ) : null}

      {roles.length === 0 ? (
        <Card>
          <p className="text-sm text-[color:var(--color-text-muted)]">
            Nenhuma rola ainda. Use o card de cima.
          </p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {roles.map((r) => (
            <li key={r.id}>
              <RoleItem
                role={r}
                onEnrich={onEnrich}
                onDelete={onDelete}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RoleItem({
  role,
  onEnrich,
  onDelete,
}: {
  role: RoleRow
  onEnrich: RolesListProps['onEnrich']
  onDelete: RolesListProps['onDelete']
}) {
  const enrich = useServerFn(enrichRole)
  void enrich // satisfy unused import
  const fetchSubs = useServerFn(listSubmissionsForCategory)

  const [open, setOpen] = useState(false)
  const [partner, setPartner] = useState(role.partnerDescription ?? '')
  const [submissionId, setSubmissionId] = useState<string>(role.submissionId ?? '')
  const [notes, setNotes] = useState(role.notes ?? '')
  const [subs, setSubs] = useState<
    Array<{ id: string; name: string; allowedFromBelt: string }>
  >([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const showSubsPicker =
    role.submissionCategory !== 'none' && role.submissionCategory !== 'other'

  async function ensureSubsLoaded() {
    if (subs.length > 0) return
    if (!showSubsPicker) return
    const list = await fetchSubs({ data: { category: role.submissionCategory } })
    setSubs(list)
  }

  return (
    <Card>
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${resultBadge(role.result)}`}
              >
                {resultLabel(role.result)}
              </span>
              <span className="text-sm font-semibold">
                {role.endPositionName}
              </span>
              <span className="text-xs text-[color:var(--color-text-subtle)]">
                · {SIDE_LABELS[role.endPositionSide]}
              </span>
            </div>
            <p className="text-xs text-[color:var(--color-text-muted)]">
              {categoryLabel(role.submissionCategory)}
              {role.submissionName ? ` · ${role.submissionName}` : ''}
              {role.partnerDescription
                ? ` · contra ${role.partnerDescription}`
                : ''}
            </p>
            {role.notes ? (
              <p className="text-sm text-[color:var(--color-text-muted)]">
                {role.notes}
              </p>
            ) : null}
          </div>
          <div className="flex gap-1.5 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (!open) await ensureSubsLoaded()
                setOpen(!open)
              }}
            >
              {open ? 'fechar' : 'detalhar'}
            </Button>
          </div>
        </div>

        {open ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              setPending(true)
              try {
                await onEnrich({
                  id: role.id,
                  submissionId: submissionId || null,
                  partnerDescription: partner.trim() || null,
                  notes: notes.trim() || null,
                })
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err))
                setPending(false)
              }
            }}
            className="space-y-3 border-t border-[color:var(--color-border)] pt-3"
          >
            <Field label="Parceiro de rola (opcional)">
              <TextInput
                type="text"
                placeholder='ex: "faixa roxa, mais pesado"'
                maxLength={280}
                value={partner}
                onChange={(e) => setPartner(e.target.value)}
              />
            </Field>
            {showSubsPicker ? (
              <Field label="Finalização específica (opcional)">
                <Select
                  value={submissionId}
                  onChange={(e) => setSubmissionId(e.target.value)}
                >
                  <option value="">— sem detalhe —</option>
                  {subs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
            <Field label="Anotações (opcional)">
              <TextArea
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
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
                  if (!confirm('Apagar essa rola?')) return
                  await onDelete(role.id)
                }}
              >
                Apagar rola
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </Card>
  )
}

// -- Taught list (técnicas passadas no dia) ----------------------------------

type TechniqueKind = 'submission' | 'technique'

type TaughtEntry = {
  id: string
  techniqueId: string
  techniqueName: string
  techniqueKind: TechniqueKind
  positionId: string | null
  positionName: string | null
  positionSide: Side | null
  notes: string | null
  createdAt: Date
}

type TaughtListProps = {
  positions: ReadonlyArray<{ id: string; name: string; side: Side }>
  techniques: ReadonlyArray<{
    id: string
    name: string
    positionId: string | null
    kind: TechniqueKind
  }>
  entries: ReadonlyArray<TaughtEntry>
  onAdd: (input: {
    techniqueId: string
    positionId: string | null
    notes: string | null
  }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

function TaughtList({
  positions,
  techniques,
  entries,
  onAdd,
  onDelete,
}: TaughtListProps) {
  const [open, setOpen] = useState(false)
  const [positionId, setPositionId] = useState<string>('')
  const [techniqueId, setTechniqueId] = useState<string>('')
  const [notes, setNotes] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const techniquesByKind = useMemo(() => {
    type T = (typeof techniques)[number]
    const grouped: Record<TechniqueKind, Array<T>> = {
      submission: [],
      technique: [],
    }
    for (const t of techniques) grouped[t.kind].push(t)
    return grouped
  }, [techniques])

  const reset = () => {
    setPositionId('')
    setTechniqueId('')
    setNotes('')
    setError(null)
  }

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="label-eyebrow">
          O que foi passado · {entries.length}
        </p>
        <button
          type="button"
          onClick={() => {
            if (open) reset()
            setOpen((v) => !v)
          }}
          className="text-xs text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)]"
        >
          {open ? 'fechar' : '+ adicionar'}
        </button>
      </div>

      {open ? (
        <Card>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!techniqueId) {
                setError('Selecione uma técnica.')
                return
              }
              setError(null)
              setPending(true)
              try {
                await onAdd({
                  techniqueId,
                  positionId: positionId || null,
                  notes: notes.trim() || null,
                })
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err))
                setPending(false)
              }
            }}
            className="space-y-3"
          >
            <Field label="Posição (opcional)">
              <Select
                value={positionId}
                onChange={(e) => setPositionId(e.target.value)}
              >
                <option value="">— qualquer —</option>
                {SIDE_ORDER.map((side) => {
                  const items = positions.filter((p) => p.side === side)
                  if (!items.length) return null
                  return (
                    <optgroup key={side} label={SIDE_LABELS[side]}>
                      {items.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  )
                })}
              </Select>
            </Field>
            <Field label="Técnica">
              <Select
                value={techniqueId}
                onChange={(e) => setTechniqueId(e.target.value)}
                required
              >
                <option value="">— selecione —</option>
                {techniquesByKind.submission.length > 0 ? (
                  <optgroup label="Finalizações">
                    {techniquesByKind.submission.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {techniquesByKind.technique.length > 0 ? (
                  <optgroup label="Técnicas">
                    {techniquesByKind.technique.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </Select>
              {techniques.length === 0 ? (
                <p className="mt-1 text-xs text-[color:var(--color-text-muted)]">
                  Nenhuma técnica catalogada. Peça ao mestre para adicionar em
                  Glossário.
                </p>
              ) : null}
            </Field>
            <Field label="Anotações (opcional)">
              <TextArea
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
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
                  reset()
                  setOpen(false)
                }}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {entries.length === 0 ? (
        <Card>
          <p className="text-sm text-[color:var(--color-text-muted)]">
            Nada registrado ainda. Anote o que o professor passou hoje.
          </p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {entries.map((e) => (
            <li key={e.id}>
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          e.techniqueKind === 'submission'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {e.techniqueKind === 'submission'
                          ? 'Finalização'
                          : 'Técnica'}
                      </span>
                      <span className="text-sm font-semibold">
                        {e.techniqueName}
                      </span>
                    </div>
                    {e.positionName ? (
                      <p className="text-xs text-[color:var(--color-text-muted)]">
                        {e.positionName}
                        {e.positionSide
                          ? ` · ${SIDE_LABELS[e.positionSide]}`
                          : ''}
                      </p>
                    ) : null}
                    {e.notes ? (
                      <p className="text-sm text-[color:var(--color-text-muted)]">
                        {e.notes}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      if (!confirm('Apagar essa técnica do dia?')) return
                      await onDelete(e.id)
                    }}
                  >
                    apagar
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

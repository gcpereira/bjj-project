import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'

import { BeltBar } from '../components/BeltBar'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, Select, TextArea, TextInput } from '../components/ui/Input'
import { PageHeader, Shell } from '../components/ui/Shell'
import type { Belt } from '../lib/belts'
import { BELT_DOT_CLASS, BELT_LABELS_PT, BELT_ORDER } from '../lib/belts'
import { listBeltHistory, recordPromotion, deletePromotion } from '../server/belt'
import { updateProfile } from '../server/profile'
import { getCurrentSession } from '../server/proposals'

export const Route = createFileRoute('/profile')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
    const history =
      session.user.role === 'master'
        ? []
        : await listBeltHistory({ data: {} })
    return { user: session.user, history }
  },
  component: ProfilePage,
})

const STRIPES_OPTIONS = [0, 1, 2, 3, 4] as const

function ProfilePage() {
  const { user, history } = Route.useLoaderData()
  const save = useServerFn(updateProfile)
  const navigate = useNavigate()

  const [name, setName] = useState(user.name)
  const [belt, setBelt] = useState<Belt>(user.currentBelt ?? 'white')
  const [stripes, setStripes] = useState<number>(user.stripes ?? 0)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      await save({
        data: {
          name: name.trim(),
          currentBelt: belt,
          stripes,
        },
      })
      window.location.href = '/'
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setPending(false)
    }
  }

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Conta"
          title="Perfil"
          description="Atualize sua faixa, graus e nome."
          back={{ to: '/' }}
        />

        <Card>
          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <InfoRow label="E-mail" value={user.email} />
            <InfoRow
              label="Papel"
              value={user.role === 'master' ? 'Mestre' : 'Aluno'}
            />
          </div>
        </Card>

        <form onSubmit={onSubmit} className="space-y-6">
          <Card>
            <Field label="Nome">
              <TextInput
                type="text"
                required
                minLength={1}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
          </Card>

          <Card>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="label-eyebrow">Faixa atual</p>
                <p className="text-xs text-[color:var(--color-text-subtle)]">
                  Pré-visualização abaixo
                </p>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {BELT_ORDER.map((b) => {
                  const selected = belt === b
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBelt(b)}
                      aria-pressed={selected}
                      className={`group flex flex-col items-center gap-2 rounded-lg border px-2 py-3 transition-all focus-ring ${
                        selected
                          ? 'border-[color:var(--color-accent)] bg-[color:var(--color-accent-subtle)]'
                          : 'border-[color:var(--color-border)] hover:border-[color:var(--color-border-strong)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-6 w-6 rounded-full ${BELT_DOT_CLASS[b]}`}
                        aria-hidden
                      />
                      <span
                        className={`text-xs font-semibold tracking-wide ${
                          selected
                            ? 'text-[color:var(--color-text)]'
                            : 'text-[color:var(--color-text-muted)]'
                        }`}
                      >
                        {BELT_LABELS_PT[b]}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="space-y-3 pt-1">
                <p className="label-eyebrow">Graus</p>
                <div className="grid grid-cols-5 gap-2">
                  {STRIPES_OPTIONS.map((n) => {
                    const selected = stripes === n
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setStripes(n)}
                        aria-pressed={selected}
                        className={`h-10 rounded-md border text-sm font-bold transition-colors focus-ring ${
                          selected
                            ? 'border-[color:var(--color-accent)] bg-[color:var(--color-accent-subtle)] text-[color:var(--color-text)]'
                            : 'border-[color:var(--color-border)] text-[color:var(--color-text-muted)] hover:border-[color:var(--color-border-strong)] hover:text-[color:var(--color-text)]'
                        }`}
                      >
                        {n}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-4">
                <p className="label-eyebrow mb-3">Como sua faixa fica</p>
                <BeltBar belt={belt} stripes={stripes} size="lg" />
                <p className="mt-2 text-xs text-[color:var(--color-text-muted)]">
                  Faixa {BELT_LABELS_PT[belt].toLowerCase()} · {stripes}{' '}
                  {stripes === 1 ? 'grau' : 'graus'}
                </p>
              </div>
            </div>
          </Card>

          {error ? (
            <p className="text-sm text-[color:var(--color-danger)]">{error}</p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                void navigate({ to: '/' })
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </form>

        {user.role !== 'master' && <BeltHistorySection history={history} />}
      </div>
    </Shell>
  )
}

// ---------------------------------------------------------------------------
// Belt history
// ---------------------------------------------------------------------------

type HistoryEntry = {
  id: string
  belt: Belt
  stripes: number
  awardedAt: string
  notes: string | null
}

function BeltHistorySection({ history }: { history: HistoryEntry[] }) {
  const record = useServerFn(recordPromotion)
  const remove = useServerFn(deletePromotion)
  const [open, setOpen] = useState(false)
  const [belt, setBelt] = useState<Belt>('white')
  const [stripes, setStripes] = useState(0)
  const [awardedAt, setAwardedAt] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  })
  const [notes, setNotes] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="label-eyebrow">Histórico de promoções</p>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-xs text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)]"
        >
          {open ? 'fechar' : '+ registrar'}
        </button>
      </div>

      {open ? (
        <Card>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              setPending(true)
              try {
                await record({
                  data: {
                    belt,
                    stripes,
                    awardedAt,
                    ...(notes.trim() ? { notes: notes.trim() } : {}),
                  },
                })
                setOpen(false)
                setNotes('')
                window.location.reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err))
                setPending(false)
              }
            }}
            className="space-y-3"
          >
            <p className="label-eyebrow">Registrar promoção</p>
            <Field label="Data">
              <input
                type="date"
                required
                value={awardedAt}
                onChange={(e) => setAwardedAt(e.target.value)}
                className="w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-sm text-[color:var(--color-text)] focus-ring"
              />
            </Field>
            <Field label="Faixa">
              <Select
                value={belt}
                onChange={(e) => setBelt(e.target.value as Belt)}
              >
                {BELT_ORDER.map((b) => (
                  <option key={b} value={b}>
                    {BELT_LABELS_PT[b]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Graus">
              <Select
                value={stripes}
                onChange={(e) => setStripes(Number(e.target.value))}
              >
                {[0, 1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Anotações (opcional)">
              <TextArea
                rows={2}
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
                onClick={() => { setOpen(false); setError(null) }}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {history.length === 0 ? (
        <Card>
          <p className="text-sm text-[color:var(--color-text-muted)]">
            Nenhuma promoção registrada ainda.
          </p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {history.map((h) => {
            const [y, m, d] = h.awardedAt.split('-')
            return (
              <li key={h.id}>
                <Card>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-block h-4 w-4 shrink-0 rounded-full ${BELT_DOT_CLASS[h.belt]}`}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {BELT_LABELS_PT[h.belt]}
                          <span className="ml-2 text-sm font-normal text-[color:var(--color-text-muted)]">
                            · {h.stripes} {h.stripes === 1 ? 'grau' : 'graus'}
                          </span>
                        </p>
                        <p className="text-xs text-[color:var(--color-text-subtle)]">
                          {d}/{m}/{y}
                        </p>
                        {h.notes ? (
                          <p className="mt-0.5 text-sm text-[color:var(--color-text-muted)]">
                            {h.notes}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm('Apagar este registro?')) return
                        await remove({ data: { id: h.id } })
                        window.location.reload()
                      }}
                      className="shrink-0 text-xs text-[color:var(--color-text-subtle)] hover:text-[color:var(--color-danger)]"
                    >
                      apagar
                    </button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="label-eyebrow">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}

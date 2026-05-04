import { createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'

import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Select, TextArea, TextInput } from '../../components/ui/Input'
import { PageHeader, Shell } from '../../components/ui/Shell'
import type { Belt } from '../../lib/belts'
import {
  BELT_DOT_CLASS,
  BELT_LABELS_PT,
  BELT_ORDER,
  isLegalAt,
} from '../../lib/belts'
import {
  createSubmission,
  deleteSubmission,
  listSubmissions,
  updateSubmission,
} from '../../server/glossary'
import { getCurrentSession } from '../../server/proposals'

const CATEGORIES = [
  { value: 'choke' as const, label: 'Estrangulamento' },
  { value: 'armlock' as const, label: 'Chave de braço' },
  { value: 'leglock' as const, label: 'Chave de perna' },
  { value: 'other' as const, label: 'Outra' },
]

export const Route = createFileRoute('/glossary/submissions')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async () => {
    const [session, items] = await Promise.all([
      getCurrentSession(),
      listSubmissions(),
    ])
    return { session, items }
  },
  component: SubmissionsPage,
})

type Category = 'choke' | 'armlock' | 'leglock' | 'other' | 'none'
type CreateCategory = Exclude<Category, 'none'>

function categoryLabel(c: Category): string {
  return CATEGORIES.find((x) => x.value === c)?.label ?? c
}

function categoryBadgeColor(c: Category): string {
  return c === 'choke'
    ? 'bg-rose-500/15 text-rose-300'
    : c === 'armlock'
      ? 'bg-blue-500/15 text-blue-300'
      : c === 'leglock'
        ? 'bg-amber-500/15 text-amber-300'
        : 'bg-neutral-500/15 text-neutral-300'
}

function SubmissionsPage() {
  const { session, items } = Route.useLoaderData()
  const currentBelt: Belt = session?.user.currentBelt ?? 'white'
  const isMaster = session?.user.role === 'master'

  const create = useServerFn(createSubmission)
  const update = useServerFn(updateSubmission)
  const remove = useServerFn(deleteSubmission)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<CreateCategory>('choke')
  const [allowedFromBelt, setAllowedFromBelt] = useState<Belt>('white')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function reset() {
    setShowForm(false)
    setEditingId(null)
    setName('')
    setCategory('choke')
    setAllowedFromBelt('white')
    setDescription('')
    setError(null)
  }

  function startEdit(s: (typeof items)[number]) {
    setShowForm(true)
    setEditingId(s.id)
    setName(s.name)
    setCategory(s.category)
    setAllowedFromBelt(s.allowedFromBelt)
    setDescription(s.description ?? '')
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      if (editingId) {
        await update({
          data: {
            id: editingId,
            name,
            category,
            allowedFromBelt,
            ...(description ? { description } : {}),
          },
        })
      } else {
        await create({
          data: {
            name,
            category,
            allowedFromBelt,
            ...(description ? { description } : {}),
          },
        })
      }
      reset()
      window.location.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setPending(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Apagar essa finalização?')) return
    try {
      await remove({ data: { id } })
      window.location.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Glossário"
          title="Finalizações"
          description={
            <>
              Sua faixa atual:{' '}
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full align-middle ${BELT_DOT_CLASS[currentBelt]}`}
                aria-hidden
              />{' '}
              <span className="font-medium text-[color:var(--color-text)]">
                {BELT_LABELS_PT[currentBelt]}
              </span>
              . Itens em cinza ainda não são legais para você.
            </>
          }
          back={{ to: '/glossary', label: 'Glossário' }}
          actions={
            isMaster && !showForm ? (
              <Button onClick={() => setShowForm(true)} size="sm">
                + Adicionar
              </Button>
            ) : null
          }
        />

        {showForm ? (
          <Card>
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-semibold">
                {editingId ? 'Editar finalização' : 'Nova finalização'}
              </h2>
              <Field label="Nome">
                <TextInput
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Categoria">
                <Select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as CreateCategory)
                  }
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Legal a partir da faixa">
                <Select
                  value={allowedFromBelt}
                  onChange={(e) => setAllowedFromBelt(e.target.value as Belt)}
                >
                  {BELT_ORDER.map((b) => (
                    <option key={b} value={b}>
                      {BELT_LABELS_PT[b]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Descrição (opcional)">
                <TextArea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
              {error ? (
                <p className="text-sm text-[color:var(--color-danger)]">
                  {error}
                </p>
              ) : null}
              <div className="flex gap-2">
                <Button type="submit" disabled={pending} size="sm">
                  {pending ? 'Salvando…' : 'Salvar'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={reset}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        {items.length === 0 ? (
          <Card>
            <p className="text-sm text-[color:var(--color-text-muted)]">
              Nenhuma finalização cadastrada.
            </p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {items.map((s) => {
              const allowed = s.allowedFromBelt
              const legal = isLegalAt(currentBelt, allowed)
              return (
                <li key={s.id}>
                  <div
                    className={`rounded-xl border p-5 transition-colors ${
                      legal
                        ? 'border-[color:var(--color-border)] bg-[color:var(--color-surface)]'
                        : 'border-[color:var(--color-border)]/60 bg-[color:var(--color-surface)]/40 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{s.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${categoryBadgeColor(
                              s.category,
                            )}`}
                          >
                            {categoryLabel(s.category)}
                          </span>
                          {s.isSeed ? (
                            <span className="rounded bg-[color:var(--color-surface-3)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[color:var(--color-text-subtle)]">
                              seed
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${BELT_DOT_CLASS[allowed]}`}
                            aria-hidden
                          />
                          {legal ? (
                            <span className="text-[color:var(--color-text-muted)]">
                              Legal para você (a partir de{' '}
                              {BELT_LABELS_PT[allowed].toLowerCase()})
                            </span>
                          ) : (
                            <span className="text-[color:var(--color-warning)]">
                              Aspiracional · legal a partir de{' '}
                              {BELT_LABELS_PT[allowed].toLowerCase()}
                            </span>
                          )}
                        </div>
                        {s.description ? (
                          <p className="text-sm text-[color:var(--color-text-muted)]">
                            {s.description}
                          </p>
                        ) : null}
                      </div>
                      {isMaster && !s.isSeed ? (
                        <div className="flex gap-1.5 shrink-0">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => startEdit(s)}
                          >
                            editar
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleDelete(s.id)}
                          >
                            apagar
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Shell>
  )
}

import { createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'

import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Select, TextArea, TextInput } from '../../components/ui/Input'
import { PageHeader, Shell } from '../../components/ui/Shell'
import {
  createPosition,
  deletePosition,
  listPositions,
  updatePosition,
} from '../../server/glossary'
import { getCurrentSession } from '../../server/proposals'

const SIDES = [
  { value: 'top' as const, label: 'Por cima (top)' },
  { value: 'bottom' as const, label: 'Por baixo (bottom)' },
  { value: 'neutral' as const, label: 'Neutro' },
]

export const Route = createFileRoute('/glossary/positions')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async () => {
    const [session, items] = await Promise.all([
      getCurrentSession(),
      listPositions(),
    ])
    return { session, items }
  },
  component: PositionsPage,
})

function sideLabel(side: 'top' | 'bottom' | 'neutral'): string {
  return side === 'top' ? 'Top' : side === 'bottom' ? 'Bottom' : 'Neutro'
}

function sideBadgeColor(side: 'top' | 'bottom' | 'neutral'): string {
  return side === 'top'
    ? 'bg-blue-500/15 text-blue-300'
    : side === 'bottom'
      ? 'bg-purple-500/15 text-purple-300'
      : 'bg-neutral-500/15 text-neutral-300'
}

function PositionsPage() {
  const { session, items } = Route.useLoaderData()
  const isMaster = session?.user.role === 'master'
  const create = useServerFn(createPosition)
  const update = useServerFn(updatePosition)
  const remove = useServerFn(deletePosition)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [side, setSide] = useState<'top' | 'bottom' | 'neutral'>('neutral')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function reset() {
    setShowForm(false)
    setEditingId(null)
    setName('')
    setSide('neutral')
    setDescription('')
    setError(null)
  }

  function startEdit(p: (typeof items)[number]) {
    setShowForm(true)
    setEditingId(p.id)
    setName(p.name)
    setSide(p.side)
    setDescription(p.description ?? '')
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
            side,
            ...(description ? { description } : {}),
          },
        })
      } else {
        await create({
          data: { name, side, ...(description ? { description } : {}) },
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
    if (!confirm('Apagar essa posição?')) return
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
          title="Posições"
          description={`${items.length} posições no catálogo.`}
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
                {editingId ? 'Editar posição' : 'Nova posição'}
              </h2>
              <Field label="Nome">
                <TextInput
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Lado">
                <Select
                  value={side}
                  onChange={(e) =>
                    setSide(e.target.value as 'top' | 'bottom' | 'neutral')
                  }
                >
                  {SIDES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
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
              Nenhuma posição cadastrada.
            </p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {items.map((p) => (
              <li key={p.id}>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{p.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${sideBadgeColor(
                            p.side,
                          )}`}
                        >
                          {sideLabel(p.side)}
                        </span>
                        {p.isSeed ? (
                          <span className="rounded bg-[color:var(--color-surface-3)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[color:var(--color-text-subtle)]">
                            seed
                          </span>
                        ) : null}
                      </div>
                      {p.description ? (
                        <p className="text-sm text-[color:var(--color-text-muted)]">
                          {p.description}
                        </p>
                      ) : null}
                    </div>
                    {isMaster && !p.isSeed ? (
                      <div className="flex gap-1.5 shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startEdit(p)}
                        >
                          editar
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(p.id)}
                        >
                          apagar
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  )
}

import { createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'

import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Select, TextArea, TextInput } from '../../components/ui/Input'
import { PageHeader, Shell } from '../../components/ui/Shell'
import {
  createTechnique,
  deleteTechnique,
  listPositions,
  listTechniques,
  updateTechnique,
} from '../../server/glossary'
import { getCurrentSession } from '../../server/proposals'

export const Route = createFileRoute('/glossary/techniques')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async () => {
    const [session, items, positions] = await Promise.all([
      getCurrentSession(),
      listTechniques(),
      listPositions(),
    ])
    return { session, items, positions }
  },
  component: TechniquesPage,
})

function sideLabel(side: 'top' | 'bottom' | 'neutral'): string {
  return side === 'top' ? 'Top' : side === 'bottom' ? 'Bottom' : 'Neutro'
}

function TechniquesPage() {
  const { session, items, positions } = Route.useLoaderData()
  const isMaster = session?.user.role === 'master'

  const create = useServerFn(createTechnique)
  const update = useServerFn(updateTechnique)
  const remove = useServerFn(deleteTechnique)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [positionId, setPositionId] = useState<string>('')
  const [videoUrl, setVideoUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function reset() {
    setShowForm(false)
    setEditingId(null)
    setName('')
    setDescription('')
    setPositionId('')
    setVideoUrl('')
    setError(null)
  }

  function startEdit(t: (typeof items)[number]) {
    setShowForm(true)
    setEditingId(t.id)
    setName(t.name)
    setDescription(t.description ?? '')
    setPositionId(t.positionId ?? '')
    setVideoUrl(t.videoUrl ?? '')
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      const payload = {
        name,
        ...(description ? { description } : {}),
        ...(positionId ? { positionId } : {}),
        ...(videoUrl ? { videoUrl } : {}),
      }
      if (editingId) {
        await update({ data: { id: editingId, ...payload } })
      } else {
        await create({ data: payload })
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
    if (!confirm('Apagar essa técnica?')) return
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
          title="Técnicas"
          description="Catálogo curado pelo mestre. Vincule a posições para consulta rápida."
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
                {editingId ? 'Editar técnica' : 'Nova técnica'}
              </h2>
              <Field label="Nome">
                <TextInput
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Descrição (opcional)">
                <TextArea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
              <Field label="Posição relacionada (opcional)">
                <Select
                  value={positionId}
                  onChange={(e) => setPositionId(e.target.value)}
                >
                  <option value="">— nenhuma —</option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({sideLabel(p.side)})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="URL do vídeo (opcional)">
                <TextInput
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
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
              Nenhuma técnica catalogada ainda.
            </p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {items.map((t) => (
              <li key={t.id}>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <p className="font-semibold">{t.name}</p>
                      {t.positionName ? (
                        <p className="text-xs text-[color:var(--color-text-muted)]">
                          {t.positionName} · {sideLabel(t.positionSide ?? 'neutral')}
                        </p>
                      ) : null}
                      {t.description ? (
                        <p className="text-sm text-[color:var(--color-text-muted)]">
                          {t.description}
                        </p>
                      ) : null}
                      {t.videoUrl ? (
                        <a
                          href={t.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-[color:var(--color-accent)] hover:underline"
                        >
                          assistir vídeo →
                        </a>
                      ) : null}
                    </div>
                    {isMaster ? (
                      <div className="flex gap-1.5 shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startEdit(t)}
                        >
                          editar
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(t.id)}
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

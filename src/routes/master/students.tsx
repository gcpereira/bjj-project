import { createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'

import { BeltBar } from '../../components/BeltBar'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Select, TextArea, TextInput } from '../../components/ui/Input'
import { PageHeader, Shell } from '../../components/ui/Shell'
import type { Belt } from '../../lib/belts'
import { BELT_LABELS_PT, BELT_ORDER } from '../../lib/belts'
import { recordPromotion } from '../../server/belt'
import {
  getCurrentSession,
  listLinkedStudents,
  listOutgoingProposals,
  proposeStudentByEmail,
  revokeProposal,
} from '../../server/proposals'

export const Route = createFileRoute('/master/students')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
    if (session.user.role !== 'master') throw redirect({ to: '/' })
  },
  loader: async () => {
    const [students, outgoing] = await Promise.all([
      listLinkedStudents(),
      listOutgoingProposals(),
    ])
    return { students, outgoing }
  },
  component: MasterStudents,
})

function MasterStudents() {
  const { students, outgoing } = Route.useLoaderData()
  const propose = useServerFn(proposeStudentByEmail)
  const revoke = useServerFn(revokeProposal)
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Mestre"
          title="Meus alunos"
          description={`${students.length} aluno${students.length === 1 ? '' : 's'} vinculado${students.length === 1 ? '' : 's'}.`}
          back={{ to: '/' }}
        />

        <section className="space-y-3">
          <p className="label-eyebrow">Vinculados</p>
          {students.length === 0 ? (
            <Card>
              <p className="text-sm text-[color:var(--color-text-muted)]">
                Nenhum aluno vinculado ainda.
              </p>
            </Card>
          ) : (
            <ul className="space-y-2">
              {students.map((s) => (
                <li key={s.id}>
                  <StudentCard student={s} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <p className="label-eyebrow">Convidar por e-mail</p>
          <Card>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                setError(null)
                setInfo(null)
                setPending(true)
                try {
                  const result = await propose({ data: { email } })
                  setEmail('')
                  setInfo(
                    result.kind === 'master_invite_new'
                      ? 'Link de convite enviado.'
                      : 'Convite criado — o aluno verá na caixa de entrada.',
                  )
                  window.location.reload()
                } catch (err) {
                  setError(err instanceof Error ? err.message : String(err))
                } finally {
                  setPending(false)
                }
              }}
              className="space-y-4"
            >
              <Field
                label="E-mail"
                hint="Se já tem conta, vê na caixa de entrada. Se não, recebe link de cadastro válido por 7 dias."
              >
                <TextInput
                  type="email"
                  required
                  inputMode="email"
                  placeholder="aluno@exemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              {info ? (
                <p className="text-sm text-[color:var(--color-success)]">
                  {info}
                </p>
              ) : null}
              {error ? (
                <p className="text-sm text-[color:var(--color-danger)]">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={pending}>
                {pending ? 'Enviando…' : 'Convidar'}
              </Button>
            </form>
          </Card>
        </section>

        <section className="space-y-3">
          <p className="label-eyebrow">Convites pendentes</p>
          {outgoing.length === 0 ? (
            <Card>
              <p className="text-sm text-[color:var(--color-text-muted)]">
                Nada pendente.
              </p>
            </Card>
          ) : (
            <ul className="space-y-2">
              {outgoing.map((p) => (
                <li key={p.id}>
                  <Card>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-medium">
                          {p.targetEmail}
                        </p>
                        <p className="text-xs text-[color:var(--color-text-muted)]">
                          {p.kind === 'master_invite_new'
                            ? 'Link de cadastro'
                            : 'Convite na caixa do aluno'}
                        </p>
                      </div>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={async () => {
                          try {
                            await revoke({ data: { proposalId: p.id } })
                            window.location.reload()
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : String(err),
                            )
                          }
                        }}
                      >
                        Revogar
                      </Button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Shell>
  )
}

// ---------------------------------------------------------------------------
// StudentCard with inline promote form
// ---------------------------------------------------------------------------

function StudentCard({
  student,
}: {
  student: {
    id: string
    name: string
    email: string
    currentBelt: Belt
    stripes: number
  }
}) {
  const promote = useServerFn(recordPromotion)
  const [open, setOpen] = useState(false)
  const [belt, setBelt] = useState<Belt>(student.currentBelt)
  const [stripes, setStripes] = useState(student.stripes)
  const [awardedAt, setAwardedAt] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  })
  const [notes, setNotes] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <Card>
      <div className="space-y-3">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate font-semibold">{student.name}</p>
            <p className="text-xs text-[color:var(--color-text-muted)]">
              {student.email} · {BELT_LABELS_PT[student.currentBelt].toLowerCase()} ·{' '}
              {student.stripes} {student.stripes === 1 ? 'grau' : 'graus'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="w-20">
              <BeltBar belt={student.currentBelt} stripes={student.stripes} size="sm" />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? 'fechar' : 'promover'}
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
                await promote({
                  data: {
                    studentId: student.id,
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
            className="space-y-3 border-t border-[color:var(--color-border)] pt-3"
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
                {pending ? 'Salvando…' : 'Confirmar promoção'}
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
        ) : null}
      </div>
    </Card>
  )
}

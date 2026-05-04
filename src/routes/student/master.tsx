import { createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'

import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, TextInput } from '../../components/ui/Input'
import { PageHeader, Shell } from '../../components/ui/Shell'
import {
  getCurrentSession,
  getMyMaster,
  listOutgoingProposals,
  requestMasterByEmail,
  revokeProposal,
} from '../../server/proposals'

export const Route = createFileRoute('/student/master')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
    if (session.user.role !== 'student') throw redirect({ to: '/' })
  },
  loader: async () => {
    const [masterLink, outgoing] = await Promise.all([
      getMyMaster(),
      listOutgoingProposals(),
    ])
    return { masterLink, outgoing }
  },
  component: StudentMaster,
})

function StudentMaster() {
  const { masterLink, outgoing } = Route.useLoaderData()
  const request = useServerFn(requestMasterByEmail)
  const revoke = useServerFn(revokeProposal)
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Aluno"
          title="Meu mestre"
          back={{ to: '/' }}
        />

        <section className="space-y-3">
          <p className="label-eyebrow">Status</p>
          <Card>
            {masterLink ? (
              <div className="space-y-1">
                <p className="font-semibold">{masterLink.name}</p>
                <p className="text-xs text-[color:var(--color-text-muted)]">
                  {masterLink.email}
                </p>
              </div>
            ) : (
              <p className="text-sm text-[color:var(--color-text-muted)]">
                Você ainda não tem um mestre vinculado.
              </p>
            )}
          </Card>
        </section>

        {!masterLink ? (
          <section className="space-y-3">
            <p className="label-eyebrow">Pedir um mestre</p>
            <Card>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  setError(null)
                  setInfo(null)
                  setPending(true)
                  try {
                    await request({ data: { email } })
                    setEmail('')
                    setInfo('Pedido enviado.')
                    window.location.reload()
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : String(err),
                    )
                  } finally {
                    setPending(false)
                  }
                }}
                className="space-y-4"
              >
                <Field
                  label="E-mail do mestre"
                  hint="Ele verá o pedido na caixa de entrada."
                >
                  <TextInput
                    type="email"
                    required
                    inputMode="email"
                    placeholder="mestre@exemplo.com"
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
                  {pending ? 'Enviando…' : 'Pedir'}
                </Button>
              </form>
            </Card>
          </section>
        ) : null}

        <section className="space-y-3">
          <p className="label-eyebrow">Pedidos pendentes</p>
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
                      <p className="truncate">{p.targetEmail}</p>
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

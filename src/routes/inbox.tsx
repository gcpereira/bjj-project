import { createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'

import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { PageHeader, Shell } from '../components/ui/Shell'
import {
  getCurrentSession,
  listInbox,
  listOutgoingProposals,
  respondToProposal,
  revokeProposal,
} from '../server/proposals'

export const Route = createFileRoute('/inbox')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async () => {
    const [incoming, outgoing] = await Promise.all([
      listInbox(),
      listOutgoingProposals(),
    ])
    return { incoming, outgoing }
  },
  component: Inbox,
})

function describeKind(kind: string): string {
  if (kind === 'student_request') return 'pediu pra ser seu aluno'
  if (kind === 'master_invite_existing') return 'convidou você como aluno'
  if (kind === 'master_invite_new') return 'convidou um e-mail novo'
  return kind
}

function kindBadge(kind: string): string {
  if (kind === 'student_request')
    return 'bg-amber-500/15 text-amber-300'
  if (kind === 'master_invite_existing')
    return 'bg-blue-500/15 text-blue-300'
  return 'bg-purple-500/15 text-purple-300'
}

function Inbox() {
  const { incoming, outgoing } = Route.useLoaderData()
  const respond = useServerFn(respondToProposal)
  const revoke = useServerFn(revokeProposal)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = () => {
    window.location.reload()
  }

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Vínculos"
          title="Caixa de entrada"
          description={
            incoming.length === 0
              ? 'Nenhuma proposta esperando resposta.'
              : `${incoming.length} proposta${incoming.length === 1 ? '' : 's'} esperando resposta.`
          }
          back={{ to: '/' }}
        />

        <section className="space-y-3">
          <p className="label-eyebrow">Recebidas</p>
          {incoming.length === 0 ? (
            <Card>
              <p className="text-sm text-[color:var(--color-text-muted)]">
                Nada por aqui.
              </p>
            </Card>
          ) : (
            <ul className="space-y-2">
              {incoming.map((p) => (
                <li key={p.id}>
                  <Card>
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${kindBadge(p.kind)}`}
                        >
                          {p.initiatorRole === 'master' ? 'mestre' : 'aluno'}
                        </span>
                        <span className="font-semibold">{p.initiatorName}</span>
                        <span className="text-xs text-[color:var(--color-text-muted)]">
                          {p.initiatorEmail}
                        </span>
                      </div>
                      <p className="text-sm">{describeKind(p.kind)}.</p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={pendingId === p.id}
                          onClick={async () => {
                            setError(null)
                            setPendingId(p.id)
                            try {
                              await respond({
                                data: { proposalId: p.id, accept: true },
                              })
                              refresh()
                            } catch (err) {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : String(err),
                              )
                              setPendingId(null)
                            }
                          }}
                        >
                          Aceitar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={pendingId === p.id}
                          onClick={async () => {
                            setError(null)
                            setPendingId(p.id)
                            try {
                              await respond({
                                data: { proposalId: p.id, accept: false },
                              })
                              refresh()
                            } catch (err) {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : String(err),
                              )
                              setPendingId(null)
                            }
                          }}
                        >
                          Recusar
                        </Button>
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <p className="label-eyebrow">Enviadas (pendentes)</p>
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
                        <p className="truncate font-medium">{p.targetEmail}</p>
                        <p className="text-xs text-[color:var(--color-text-muted)]">
                          {describeKind(p.kind)}
                        </p>
                      </div>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={pendingId === p.id}
                        onClick={async () => {
                          setError(null)
                          setPendingId(p.id)
                          try {
                            await revoke({ data: { proposalId: p.id } })
                            refresh()
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : String(err),
                            )
                            setPendingId(null)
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

        {error ? (
          <p className="text-sm text-[color:var(--color-danger)]">{error}</p>
        ) : null}
      </div>
    </Shell>
  )
}

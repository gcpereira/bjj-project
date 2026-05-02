import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { Card } from '../components/ui/Card'
import { Shell } from '../components/ui/Shell'
import { getCurrentSession, getProposalByToken } from '../server/proposals'

const searchSchema = z.object({
  token: z.string().min(10),
})

export const Route = createFileRoute('/accept-invite')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ deps }) => {
    const session = await getCurrentSession()
    if (session) throw redirect({ to: '/inbox' })
    const proposal = await getProposalByToken({ data: { token: deps.token } })
    if (!proposal || !proposal.isUsable) {
      return { ok: false as const }
    }
    throw redirect({ to: '/sign-up', search: { invite: deps.token } })
  },
  component: AcceptInvite,
})

function AcceptInvite() {
  return (
    <Shell bare>
      <div className="mx-auto max-w-sm space-y-6 pt-16 text-center sm:pt-24">
        <p className="label-eyebrow">Convite</p>
        <h1 className="text-2xl font-bold tracking-tight">
          Esse convite não é mais válido
        </h1>
        <Card>
          <p className="text-sm text-[color:var(--color-text-muted)]">
            Pode estar expirado, já usado ou revogado pelo mestre.
          </p>
        </Card>
        <Link
          to="/sign-in"
          className="text-sm text-[color:var(--color-accent)] hover:underline"
        >
          Voltar para entrar
        </Link>
      </div>
    </Shell>
  )
}

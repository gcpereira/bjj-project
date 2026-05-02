import {
  Link,
  createFileRoute,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useState } from 'react'
import { z } from 'zod'

import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, Select, TextInput } from '../components/ui/Input'
import { Shell } from '../components/ui/Shell'
import { signUp } from '../lib/auth-client'
import { setOwnRole } from '../server/profile'
import {
  acceptInviteByToken,
  getCurrentSession,
  getProposalByToken,
} from '../server/proposals'

const searchSchema = z.object({
  invite: z.string().optional(),
})

export const Route = createFileRoute('/sign-up')({
  validateSearch: searchSchema,
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (session) throw redirect({ to: '/' })
  },
  loaderDeps: ({ search }) => ({ invite: search.invite }),
  loader: async ({ deps }) => {
    if (!deps.invite) return { invite: null }
    const proposal = await getProposalByToken({
      data: { token: deps.invite },
    })
    return { invite: proposal ? { ...proposal, token: deps.invite } : null }
  },
  component: SignUp,
})

function SignUp() {
  const { invite } = Route.useLoaderData()
  const router = useRouter()
  const acceptInvite = useServerFn(acceptInviteByToken)
  const applyRole = useServerFn(setOwnRole)

  const lockedEmail = invite?.isUsable ? invite.targetEmail : null
  const lockedRole = invite?.isUsable ? ('student' as const) : null

  const [name, setName] = useState('')
  const [email, setEmail] = useState(lockedEmail ?? '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'master' | 'student'>(
    lockedRole ?? 'student',
  )
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const inviteUnusableMessage =
    invite && !invite.isUsable
      ? 'Esse convite não está mais válido (expirado, já usado ou revogado).'
      : null

  return (
    <Shell bare>
      <div className="mx-auto max-w-sm space-y-8 pt-12 sm:pt-16">
        <header className="space-y-3 text-center">
          <div className="inline-flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block h-2.5 w-2.5 rounded-full bg-[color:var(--color-accent)]"
            />
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--color-text-muted)]">
              bjj.tracker
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Criar conta</h1>
        </header>

        {invite?.isUsable ? (
          <div className="rounded-lg border border-[color:var(--color-accent)]/30 bg-[color:var(--color-accent-subtle)] p-3 text-sm">
            Você foi convidado por{' '}
            <span className="font-semibold">{invite.initiatorName}</span>. Sua
            conta será criada como aluno e vinculada automaticamente.
          </div>
        ) : null}
        {inviteUnusableMessage ? (
          <div className="rounded-lg border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 p-3 text-sm text-[color:var(--color-warning)]">
            {inviteUnusableMessage} Você ainda pode criar uma conta normal.
          </div>
        ) : null}

        <Card>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              setPending(true)
              try {
                if (invite?.isUsable) {
                  await acceptInvite({
                    data: { token: invite.token, name, password },
                  })
                  window.location.href = '/'
                  return
                }
                const result = await signUp.email({
                  name,
                  email,
                  password,
                  role,
                })
                if (result.error) {
                  throw new Error(
                    result.error.message ?? 'Falha no cadastro.',
                  )
                }
                // Better Auth additionalFields may not persist role reliably
                // via the client — set it explicitly right after signup.
                await applyRole({ data: { role } })
                await router.invalidate()
                window.location.href = '/'
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err))
              } finally {
                setPending(false)
              }
            }}
            className="space-y-4"
          >
            <Field label="Nome">
              <TextInput
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="E-mail">
              <TextInput
                type="email"
                required
                disabled={!!lockedEmail}
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Senha" hint="Mínimo 8 caracteres.">
              <TextInput
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>

            <Field label="Eu sou">
              <Select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as 'master' | 'student')
                }
                disabled={lockedRole !== null}
              >
                <option value="student">Aluno</option>
                <option value="master">Mestre</option>
              </Select>
            </Field>

            {error ? (
              <p className="text-sm text-[color:var(--color-danger)]">{error}</p>
            ) : null}
            <Button type="submit" fullWidth disabled={pending}>
              {pending ? 'Criando…' : 'Criar conta'}
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-[color:var(--color-text-muted)]">
          Já tem conta?{' '}
          <Link
            to="/sign-in"
            className="font-semibold text-[color:var(--color-accent)] hover:underline"
          >
            Entrar
          </Link>
        </p>
      </div>
    </Shell>
  )
}

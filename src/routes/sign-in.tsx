import {
  Link,
  createFileRoute,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, TextInput } from '../components/ui/Input'
import { Shell } from '../components/ui/Shell'
import { signIn } from '../lib/auth-client'
import { getCurrentSession } from '../server/proposals'

export const Route = createFileRoute('/sign-in')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (session) throw redirect({ to: '/' })
  },
  component: SignIn,
})

function SignIn() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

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
          <h1 className="text-3xl font-bold tracking-tight">Entrar</h1>
        </header>

        <Card>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              setPending(true)
              const result = await signIn.email({ email, password })
              setPending(false)
              if (result.error) {
                setError(result.error.message ?? 'Falha ao entrar.')
                return
              }
              await router.invalidate()
              window.location.href = '/'
            }}
            className="space-y-4"
          >
            <Field label="E-mail">
              <TextInput
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Senha">
              <TextInput
                type="password"
                required
                minLength={8}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {error ? (
              <p className="text-sm text-[color:var(--color-danger)]">{error}</p>
            ) : null}
            <Button type="submit" fullWidth disabled={pending}>
              {pending ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-[color:var(--color-text-muted)]">
          Sem conta?{' '}
          <Link
            to="/sign-up"
            className="font-semibold text-[color:var(--color-accent)] hover:underline"
          >
            Criar conta
          </Link>
        </p>
      </div>
    </Shell>
  )
}

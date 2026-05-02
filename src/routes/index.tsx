import { Link, createFileRoute, redirect } from '@tanstack/react-router'

import { BeltBar } from '../components/BeltBar'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Shell } from '../components/ui/Shell'
import { signOut } from '../lib/auth-client'
import { BELT_LABELS_PT } from '../lib/belts'
import {
  countPendingInbox,
  getCurrentSession,
  getMyMaster,
  listLinkedStudents,
} from '../server/proposals'
import { getTodayTraining } from '../server/training'

export const Route = createFileRoute('/')({
  loader: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })

    const [pendingInbox, masterLink, students, today] = await Promise.all([
      countPendingInbox(),
      session.user.role === 'student' ? getMyMaster() : Promise.resolve(null),
      session.user.role === 'master'
        ? listLinkedStudents()
        : Promise.resolve(null),
      getTodayTraining({ data: {} }),
    ])

    return { session, pendingInbox, masterLink, students, today }
  },
  component: Home,
})

function Home() {
  const { session, pendingInbox, masterLink, students, today } =
    Route.useLoaderData()
  const belt = session.user.currentBelt ?? 'white'
  const stripes = session.user.stripes ?? 0
  const isMaster = session.user.role === 'master'

  const wins = today.roles.filter((r) => r.result === 'won').length
  const losses = today.roles.filter((r) => r.result === 'lost').length
  const draws = today.roles.filter((r) => r.result === 'draw').length

  return (
    <Shell>
      <div className="space-y-8">
        {/* Hero */}
        <Card emphasis>
          <div className="space-y-5">
            <div className="space-y-1">
              <p className="label-eyebrow">
                {isMaster ? 'Mestre' : 'Aluno'}
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {session.user.name}
              </h1>
            </div>
            <BeltBar belt={belt} stripes={stripes} size="lg" />
            <p className="text-sm text-[color:var(--color-text-muted)]">
              Faixa {BELT_LABELS_PT[belt].toLowerCase()} ·{' '}
              <span className="text-[color:var(--color-text)]">{stripes}</span>{' '}
              {stripes === 1 ? 'grau' : 'graus'}
            </p>
          </div>
        </Card>

        {/* Today's training CTA */}
        <Link
          to="/log"
          className="group block rounded-xl border border-[color:var(--color-accent)]/30 bg-gradient-to-br from-[color:var(--color-accent-subtle)] to-[color:var(--color-surface)] p-5 transition-all hover:border-[color:var(--color-accent)]/60"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="label-eyebrow">Treino de hoje</p>
              {today.session ? (
                <>
                  <p className="font-semibold">
                    {today.session.academyName}
                    <span className="text-[color:var(--color-text-muted)]">
                      {' '}
                      ·{' '}
                      {today.session.type === 'class' ? 'Aula' : 'Open mat'}
                    </span>
                  </p>
                  <p className="text-xs text-[color:var(--color-text-muted)]">
                    {today.roles.length}{' '}
                    {today.roles.length === 1 ? 'rola' : 'rolas'} ·{' '}
                    <span className="text-emerald-300">{wins}W</span>{' '}
                    <span className="text-rose-300">{losses}L</span>{' '}
                    <span className="text-neutral-300">{draws}E</span>
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold">Logar treino</p>
                  <p className="text-xs text-[color:var(--color-text-muted)]">
                    Pre-log de 3 toques: resultado · posição · finalização.
                  </p>
                </>
              )}
            </div>
            <span className="shrink-0 text-2xl text-[color:var(--color-accent)] transition-transform group-hover:translate-x-1">
              →
            </span>
          </div>
        </Link>

        {/* Master/student section */}
        {isMaster ? (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <p className="label-eyebrow">Alunos vinculados</p>
              <Link
                to="/master/students"
                className="text-xs text-[color:var(--color-accent)] hover:underline"
              >
                gerenciar →
              </Link>
            </div>
            <Card>
              {students && students.length > 0 ? (
                <ul className="-mx-2 -my-2 divide-y divide-[color:var(--color-border)]">
                  {students.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-3 px-2 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{s.name}</p>
                        <p className="text-xs text-[color:var(--color-text-muted)]">
                          {s.email}
                        </p>
                      </div>
                      <div className="w-20 shrink-0">
                        <BeltBar
                          belt={s.currentBelt}
                          stripes={s.stripes}
                          size="sm"
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-center py-2 space-y-3">
                  <p className="text-sm text-[color:var(--color-text-muted)]">
                    Nenhum aluno vinculado ainda.
                  </p>
                  <Link to="/master/students">
                    <Button variant="secondary" size="sm">
                      Convidar primeiro aluno
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          </section>
        ) : (
          <section className="space-y-3">
            <p className="label-eyebrow">Mestre</p>
            <Card>
              {masterLink ? (
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{masterLink.name}</p>
                    <p className="text-xs text-[color:var(--color-text-muted)]">
                      {masterLink.email}
                    </p>
                  </div>
                  <Link
                    to="/student/master"
                    className="text-xs text-[color:var(--color-accent)] hover:underline shrink-0"
                  >
                    detalhes →
                  </Link>
                </div>
              ) : (
                <div className="text-center py-2 space-y-3">
                  <p className="text-sm text-[color:var(--color-text-muted)]">
                    Sem mestre vinculado.
                  </p>
                  <Link to="/student/master">
                    <Button variant="secondary" size="sm">
                      Pedir um mestre
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          </section>
        )}

        {/* Quick nav grid */}
        <section className="space-y-3">
          <p className="label-eyebrow">Ir para</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NavCard
              to="/glossary"
              title="Glossário"
              description="Posições, finalizações e técnicas"
            />
            <NavCard
              to="/milestones"
              title="Metas"
              description="Objetivos de treino"
            />
            <NavCard
              to="/stats"
              title="Estatísticas"
              description="Posições, rolas e finalizações"
            />
            <NavCard
              to="/inbox"
              title="Caixa de entrada"
              description="Convites pendentes"
              badge={pendingInbox}
            />
            <NavCard
              to="/profile"
              title="Perfil"
              description="Faixa, graus e nome"
            />
          </div>
        </section>

        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={async () => {
              await signOut()
              window.location.href = '/sign-in'
            }}
            className="text-xs text-[color:var(--color-text-subtle)] hover:text-[color:var(--color-danger)] transition-colors"
          >
            Sair
          </button>
        </div>
      </div>
    </Shell>
  )
}

type NavCardProps = {
  to: '/glossary' | '/inbox' | '/profile' | '/log' | '/stats' | '/milestones'
  title: string
  description: string
  badge?: number
}

function NavCard({ to, title, description, badge }: NavCardProps) {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 transition-all hover:border-[color:var(--color-border-strong)] hover:bg-[color:var(--color-surface-2)]"
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1 min-w-0">
          <p className="font-semibold tracking-tight">{title}</p>
          <p className="text-xs text-[color:var(--color-text-muted)]">
            {description}
          </p>
        </div>
        {badge && badge > 0 ? (
          <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[color:var(--color-accent)] px-1.5 text-[10px] font-bold text-black">
            {badge}
          </span>
        ) : (
          <span className="ml-2 text-[color:var(--color-text-subtle)] transition-transform group-hover:translate-x-0.5">
            →
          </span>
        )}
      </div>
    </Link>
  )
}

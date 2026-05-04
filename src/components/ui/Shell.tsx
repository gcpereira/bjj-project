import { Link, useRouterState } from '@tanstack/react-router'
import {
  BookOpen,
  Dumbbell,
  History,
  House,
  TrendingUp,
  Target,
  User,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { useNav } from '../../lib/nav-context'

type NavItem = {
  to: string
  label: string
  Icon: LucideIcon
  matchPrefix?: string
}

const STUDENT_NAV: NavItem[] = [
  { to: '/', label: 'Início', Icon: House },
  { to: '/log', label: 'Treino', Icon: Dumbbell },
  { to: '/history', label: 'Histórico', Icon: History },
  { to: '/milestones', label: 'Metas', Icon: Target },
  { to: '/stats', label: 'Estatísticas', Icon: TrendingUp },
  { to: '/glossary', label: 'Glossário', Icon: BookOpen, matchPrefix: '/glossary' },
  { to: '/profile', label: 'Perfil', Icon: User },
]

const MASTER_NAV: NavItem[] = [
  { to: '/', label: 'Início', Icon: House },
  { to: '/master/students', label: 'Alunos', Icon: Users, matchPrefix: '/master' },
  { to: '/glossary', label: 'Glossário', Icon: BookOpen, matchPrefix: '/glossary' },
  { to: '/profile', label: 'Perfil', Icon: User },
]

function isActive(item: NavItem, pathname: string): boolean {
  if (item.matchPrefix) return pathname.startsWith(item.matchPrefix)
  return pathname === item.to
}

type Props = {
  children: ReactNode
  bare?: boolean
  nav?: boolean
}

export function Shell({ children, bare, nav }: Props) {
  const { role } = useNav()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  if (bare) {
    return (
      <div className="min-h-screen bg-[color:var(--color-bg)]">
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
          {children}
        </main>
      </div>
    )
  }

  if (nav && role) {
    const items = role === 'master' ? MASTER_NAV : STUDENT_NAV

    return (
      <div className="min-h-screen bg-[color:var(--color-bg)]">
        {/* Desktop sidebar */}
        <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-56 md:flex-col border-r border-[color:var(--color-border)] bg-[color:var(--color-bg)]">
          <div className="flex h-14 shrink-0 items-center border-b border-[color:var(--color-border)] px-5">
            <Link
              to="/"
              className="flex items-center gap-2 text-sm font-bold tracking-wider uppercase"
            >
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[color:var(--color-accent)]" />
              bjj.tracker
            </Link>
          </div>
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
            {items.map((item) => {
              const active = isActive(item, pathname)
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active
                      ? 'bg-[color:var(--color-surface-2)] text-[color:var(--color-text)]'
                      : 'text-[color:var(--color-text-muted)] hover:bg-[color:var(--color-surface)] hover:text-[color:var(--color-text)]'
                    }`}
                >
                  <item.Icon size={18} />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </aside>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-40 flex h-12 items-center border-b border-[color:var(--color-border)] bg-[color:var(--color-bg)]/80 px-4 backdrop-blur md:hidden">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-bold tracking-wider uppercase"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[color:var(--color-accent)]" />
            bjj.tracker
          </Link>
        </header>

        {/* Content */}
        <main className="px-4 pb-24 pt-6 sm:px-6 md:ml-56 md:pb-10 md:pt-8 lg:px-10">
          <div className="mx-auto max-w-2xl">
            {children}
          </div>
        </main>

        {/* Mobile bottom nav */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-[color:var(--color-border)] bg-[color:var(--color-bg)]/90 backdrop-blur md:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {items.map((item) => {
            const active = isActive(item, pathname)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-1 flex-col items-center justify-center gap-1 transition-colors ${active
                    ? 'text-[color:var(--color-accent)]'
                    : 'text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)]'
                  }`}
              >
                <item.Icon size={20} />
              </Link>
            )
          })}
        </nav>
      </div>
    )
  }

  // Fallback: legacy layout with top bar (no nav prop or role not loaded yet)
  return (
    <div className="min-h-screen bg-[color:var(--color-bg)]">
      <TopBar />
      <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
        {children}
      </main>
    </div>
  )
}

function TopBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-[color:var(--color-border)] bg-[color:var(--color-bg)]/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2 text-sm font-bold tracking-wider uppercase"
        >
          <span
            aria-hidden
            className="inline-block h-2.5 w-2.5 rounded-full bg-[color:var(--color-accent)]"
          />
          bjj.tracker
        </Link>
      </div>
    </header>
  )
}

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: ReactNode
  actions?: ReactNode
  back?: { to: string; label?: string }
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
}: PageHeaderProps) {
  return (
    <div className="space-y-3">
      {back ? (
        <Link
          to={back.to}
          className="text-xs text-[color:var(--color-text-muted)] hover:text-[color:var(--color-text)] transition-colors"
        >
          ← {back.label ?? 'Voltar'}
        </Link>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          {eyebrow ? <p className="label-eyebrow">{eyebrow}</p> : null}
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="text-sm text-[color:var(--color-text-muted)]">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
    </div>
  )
}

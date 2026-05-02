import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  /** Hide the top brand bar (auth pages). */
  bare?: boolean
}

export function Shell({ children, bare }: Props) {
  return (
    <div className="min-h-screen bg-[color:var(--color-bg)]">
      {!bare ? <TopBar /> : null}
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

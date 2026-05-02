import type { HTMLAttributes, ReactNode } from 'react'

type Props = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode
  /** Adds extra padding for "hero" cards */
  emphasis?: boolean
}

export function Card({ children, emphasis, className, ...rest }: Props) {
  const cls = [
    'rounded-xl border border-[color:var(--color-border)]',
    emphasis
      ? 'bg-gradient-to-b from-[color:var(--color-surface-2)] to-[color:var(--color-surface)] p-6 sm:p-8'
      : 'bg-[color:var(--color-surface)] p-5',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div {...rest} className={cls}>
      {children}
    </div>
  )
}

import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'

const FIELD_BASE =
  'w-full rounded-md bg-[color:var(--color-surface-2)] border border-[color:var(--color-border)] ' +
  'px-3 py-2 text-sm text-[color:var(--color-text)] placeholder:text-[color:var(--color-text-subtle)] ' +
  'focus-ring focus:border-[color:var(--color-accent)] disabled:opacity-50 ' +
  'transition-colors'

type LabelProps = {
  label: string
  hint?: string
  children: ReactNode
}

export function Field({ label, hint, children }: LabelProps) {
  return (
    <label className="block space-y-1.5">
      <span className="label-eyebrow block">{label}</span>
      {children}
      {hint ? (
        <span className="block text-xs text-[color:var(--color-text-subtle)]">
          {hint}
        </span>
      ) : null}
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={[FIELD_BASE, 'h-10', props.className ?? ''].join(' ')}
    />
  )
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={[FIELD_BASE, props.className ?? ''].join(' ')}
    />
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={[FIELD_BASE, 'h-10 pr-8 appearance-none', props.className ?? '']
        .filter(Boolean)
        .join(' ')}
    />
  )
}

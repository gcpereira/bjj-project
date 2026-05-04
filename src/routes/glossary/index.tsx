import { Link, createFileRoute, redirect } from '@tanstack/react-router'

import { PageHeader, Shell } from '../../components/ui/Shell'
import { getCurrentSession } from '../../server/proposals'

export const Route = createFileRoute('/glossary/')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  component: GlossaryIndex,
})

function GlossaryIndex() {
  const cards: ReadonlyArray<{
    to:
      | '/glossary/positions'
      | '/glossary/submissions'
      | '/glossary/techniques'
      | '/glossary/regras'
    title: string
    desc: string
    accent: string
  }> = [
    {
      to: '/glossary/positions',
      title: 'Posições',
      desc: 'Guardas, controles, posições de finalização. Curadoria do mestre.',
      accent: 'from-blue-600/30 to-transparent',
    },
    {
      to: '/glossary/submissions',
      title: 'Finalizações',
      desc: 'Estrangulamentos, chaves de braço e de perna. Filtro por faixa.',
      accent: 'from-purple-600/30 to-transparent',
    },
    {
      to: '/glossary/techniques',
      title: 'Técnicas',
      desc: 'Técnicas catalogadas pelo mestre, vinculadas a posições.',
      accent: 'from-amber-600/30 to-transparent',
    },
    {
      to: '/glossary/regras',
      title: 'Regras',
      desc: 'Faltas universais, restrições por faixa, lapela e cervical (IBJJF 2024-2025).',
      accent: 'from-emerald-600/30 to-transparent',
    },
  ]

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Conhecimento"
          title="Glossário"
          description="Vocabulário canônico da academia."
          back={{ to: '/' }}
        />

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {cards.map((c) => (
            <li key={c.to}>
              <Link
                to={c.to}
                className="group block h-full rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 transition-all hover:border-[color:var(--color-border-strong)] hover:bg-[color:var(--color-surface-2)]"
              >
                <div
                  className={`mb-4 h-1 w-12 rounded-full bg-gradient-to-r ${c.accent}`}
                  aria-hidden
                />
                <p className="font-bold tracking-tight">{c.title}</p>
                <p className="mt-1 text-xs text-[color:var(--color-text-muted)]">
                  {c.desc}
                </p>
                <span className="mt-3 inline-block text-xs text-[color:var(--color-accent)] transition-transform group-hover:translate-x-0.5">
                  abrir →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  )
}

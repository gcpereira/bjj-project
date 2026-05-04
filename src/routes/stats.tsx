import { createFileRoute, redirect } from '@tanstack/react-router'

import { Card } from '../components/ui/Card'
import { PageHeader, Shell } from '../components/ui/Shell'
import { getCurrentSession } from '../server/proposals'
import { getProfileStats } from '../server/training'

const SIDE_LABELS: Record<'top' | 'bottom' | 'neutral', string> = {
  top: 'Top',
  bottom: 'Bottom',
  neutral: 'Neutro',
}

export const Route = createFileRoute('/stats')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  loader: async () => getProfileStats(),
  component: StatsPage,
})

function StatsPage() {
  const { sessions, rolas, topPositions, topSuffered, topApplied, topTaught } =
    Route.useLoaderData()

  const winPct =
    rolas.total > 0 ? Math.round((rolas.won / rolas.total) * 100) : null

  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Aluno"
          title="Estatísticas"
          description="Baseado no histórico de treinos registrados."
          back={{ to: '/' }}
        />

        {/* Resumo geral */}
        <section className="space-y-3">
          <p className="label-eyebrow">Resumo geral</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Sessões" value={sessions} />
            <StatCard label="Rolas" value={rolas.total} />
            <StatCard label="Vitórias" value={rolas.won} accent="green" />
            <StatCard label="Derrotas" value={rolas.lost} accent="red" />
          </div>
          {rolas.total > 0 ? (
            <Card>
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-xs text-[color:var(--color-text-muted)]">
                  <span>
                    {rolas.won}W · {rolas.lost}L · {rolas.draw}E
                  </span>
                  {winPct !== null ? (
                    <span className="font-semibold text-[color:var(--color-text)]">
                      {winPct}% vitórias
                    </span>
                  ) : null}
                </div>
                <WinRateBar won={rolas.won} lost={rolas.lost} draw={rolas.draw} />
              </div>
            </Card>
          ) : null}
        </section>

        {/* Top posições */}
        {topPositions.length > 0 ? (
          <section className="space-y-3">
            <p className="label-eyebrow">Posições mais frequentes</p>
            <ul className="space-y-2">
              {topPositions.map((p) => (
                <li key={p.positionId}>
                  <Card>
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-semibold">
                            {p.positionName}
                          </span>
                          <span className="ml-2 text-xs text-[color:var(--color-text-muted)]">
                            · {SIDE_LABELS[p.positionSide]}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs text-[color:var(--color-text-muted)]">
                          {p.total} rola{p.total !== 1 ? 's' : ''} ·{' '}
                          <span className="text-emerald-300">{p.won}W</span>{' '}
                          <span className="text-rose-300">{p.lost}L</span>{' '}
                          <span className="text-neutral-400">{p.draw}E</span>
                        </span>
                      </div>
                      <WinRateBar won={p.won} lost={p.lost} draw={p.draw} />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Finalizações sofridas e aplicadas */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <RankList
            title="Finalizações sofridas"
            items={topSuffered}
            empty="Nenhuma registrada ainda."
            badgeClass="bg-rose-500/15 text-rose-300"
          />
          <RankList
            title="Finalizações aplicadas"
            items={topApplied}
            empty="Nenhuma registrada ainda."
            badgeClass="bg-emerald-500/15 text-emerald-300"
          />
        </div>

        {/* Técnicas mais passadas */}
        {topTaught.length > 0 ? (
          <section className="space-y-3">
            <p className="label-eyebrow">Mais passado em aula</p>
            <ul className="space-y-2">
              {topTaught.map((t, i) => (
                <li key={`${t.techniqueName}-${i}`}>
                  <Card>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            t.techniqueKind === 'submission'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-sky-500/15 text-sky-300'
                          }`}
                        >
                          {t.techniqueKind === 'submission'
                            ? 'Final.'
                            : 'Técnica'}
                        </span>
                        <span className="truncate font-medium">
                          {t.techniqueName}
                        </span>
                      </div>
                      <span className="shrink-0 text-sm text-[color:var(--color-text-muted)]">
                        {t.count}×
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {rolas.total === 0 && sessions === 0 ? (
          <Card>
            <p className="text-sm text-[color:var(--color-text-muted)]">
              Nenhum dado ainda. Comece a logar treinos para ver suas
              estatísticas.
            </p>
          </Card>
        ) : null}
      </div>
    </Shell>
  )
}

// -- Primitives ---------------------------------------------------------------

function StatCard({
  label,
  value,
  accent,
}: {
  label: string
  value: number
  accent?: 'green' | 'red'
}) {
  return (
    <Card>
      <div className="space-y-1">
        <p className="label-eyebrow">{label}</p>
        <p
          className={`text-3xl font-bold tracking-tight ${
            accent === 'green'
              ? 'text-emerald-300'
              : accent === 'red'
                ? 'text-rose-300'
                : 'text-[color:var(--color-text)]'
          }`}
        >
          {value}
        </p>
      </div>
    </Card>
  )
}

function WinRateBar({
  won,
  lost,
  draw,
}: {
  won: number
  lost: number
  draw: number
}) {
  const total = won + lost + draw
  if (total === 0) return null
  const wonPct = (won / total) * 100
  const lostPct = (lost / total) * 100
  const drawPct = (draw / total) * 100
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-[color:var(--color-surface-3)]">
      {won > 0 ? (
        <div
          className="h-full bg-emerald-500"
          style={{ width: `${wonPct}%` }}
        />
      ) : null}
      {draw > 0 ? (
        <div
          className="h-full bg-neutral-500"
          style={{ width: `${drawPct}%` }}
        />
      ) : null}
      {lost > 0 ? (
        <div
          className="h-full bg-rose-500"
          style={{ width: `${lostPct}%` }}
        />
      ) : null}
    </div>
  )
}

function RankList({
  title,
  items,
  empty,
  badgeClass,
}: {
  title: string
  items: ReadonlyArray<{ techniqueName: string; count: number }>
  empty: string
  badgeClass: string
}) {
  return (
    <section className="space-y-3">
      <p className="label-eyebrow">{title}</p>
      {items.length === 0 ? (
        <Card>
          <p className="text-sm text-[color:var(--color-text-muted)]">{empty}</p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {items.map((item, i) => (
            <li key={`${item.techniqueName}-${i}`}>
              <Card>
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate font-medium">
                    {item.techniqueName}
                  </span>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 text-xs font-bold ${badgeClass}`}
                  >
                    {item.count}×
                  </span>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

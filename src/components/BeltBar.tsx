import type { Belt } from '../lib/belts'
import { BELT_BAR_CLASS, stripeColorOn } from '../lib/belts'

type Props = {
  belt: Belt
  stripes: number
  /** Visual size: 'sm' for inline, 'md' for header card. */
  size?: 'sm' | 'md' | 'lg'
}

const HEIGHTS: Record<NonNullable<Props['size']>, string> = {
  sm: 'h-2.5',
  md: 'h-4',
  lg: 'h-6',
}

const STRIPE_HEIGHTS: Record<NonNullable<Props['size']>, string> = {
  sm: 'h-1.5 w-[2px]',
  md: 'h-3 w-[4px]',
  lg: 'h-4 w-[5px]',
}

export function BeltBar({ belt, stripes, size = 'md' }: Props) {
  const h = HEIGHTS[size]
  const stripeBg = stripeColorOn(belt)
  // The "ponta" (black tip with stripes) is ~22% of belt width, on the right.
  return (
    <div
      className={`relative w-full overflow-hidden rounded-sm ${BELT_BAR_CLASS[belt]} ${h}`}
      role="img"
      aria-label={`Faixa ${belt} com ${stripes} ${stripes === 1 ? 'grau' : 'graus'}`}
    >
      {/* ponta (black tip) — sempre presente em uma faixa real */}
      <div
        className={`absolute right-0 top-0 h-full ${
          belt === 'black' ? 'bg-neutral-700' : 'bg-neutral-900'
        }`}
        style={{ width: '22%' }}
      >
        <div className="flex h-full items-center justify-center gap-[3px] px-1">
          {Array.from({ length: 4 }).map((_, i) => {
            // Stripes fill from the outer edge (right) inward, like real belts.
            const filled = i >= 4 - stripes
            return (
              <span
                key={i}
                className={`${STRIPE_HEIGHTS[size]} rounded-[1px] ${
                  filled ? stripeBg : 'bg-transparent'
                }`}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

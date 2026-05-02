export const BELT_ORDER = [
  'white',
  'blue',
  'purple',
  'brown',
  'black',
] as const

export type Belt = (typeof BELT_ORDER)[number]

export function beltRank(belt: Belt): number {
  return BELT_ORDER.indexOf(belt)
}

export function isLegalAt(currentBelt: Belt, allowedFrom: Belt): boolean {
  return beltRank(currentBelt) >= beltRank(allowedFrom)
}

export const BELT_LABELS_PT: Record<Belt, string> = {
  white: 'Branca',
  blue: 'Azul',
  purple: 'Roxa',
  brown: 'Marrom',
  black: 'Preta',
}

// Tailwind color utilities tuned for the dark dojo theme.
// White belt gets a ring instead of bg so it stays visible on bg-neutral-950.
// Black belt has a ring so it doesn't disappear into the surface.
export const BELT_DOT_CLASS: Record<Belt, string> = {
  white: 'bg-neutral-50 ring-1 ring-neutral-400',
  blue: 'bg-blue-600',
  purple: 'bg-purple-600',
  brown: 'bg-amber-700',
  black: 'bg-neutral-950 ring-1 ring-neutral-600',
}

// Larger version for hero displays
export const BELT_BAR_CLASS: Record<Belt, string> = {
  white: 'bg-neutral-100 ring-1 ring-neutral-400',
  blue: 'bg-blue-600',
  purple: 'bg-purple-600',
  brown: 'bg-amber-700',
  black: 'bg-neutral-900 ring-1 ring-neutral-700',
}

// Stripes are white tape on the dark "ponta" of the belt, regardless of belt color.
export function stripeColorOn(_belt: Belt): string {
  return 'bg-neutral-50'
}

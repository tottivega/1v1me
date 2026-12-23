import type { ColorName } from '@shared/games/colorword'

/** The six paints. `deep` is the same paint in the shade. */
export const PAINT: Record<ColorName, { name: string; fill: string; deep: string }> = {
  red: { name: 'Red', fill: '#ee2737', deep: '#b8142a' },
  yellow: { name: 'Yellow', fill: '#ffd51f', deep: '#e0a50c' },
  green: { name: 'Green', fill: '#1fae4b', deep: '#0f8236' },
  blue: { name: 'Blue', fill: '#2a7bff', deep: '#1a55c4' },
  purple: { name: 'Purple', fill: '#8a3ff0', deep: '#6424bd' },
  pink: { name: 'Pink', fill: '#ff8fcb', deep: '#e562a8' },
}

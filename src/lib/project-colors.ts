import type { ClientPreferences } from '@/types/client-preferences'

/** Swatches offered in project settings; also the pool for automatic colours. */
export const PROJECT_COLOUR_PALETTE = [
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#84cc16',
  '#eab308',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#a855f7',
  '#6366f1',
] as const

function hashName(name: string): number {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return Math.abs(hash)
}

/** Chosen colour, else an automatic one from the name when enabled, else null. */
export function resolveProjectColour(
  project: { id: string; name: string },
  preferences: Pick<ClientPreferences, 'project_colors' | 'project_colors_auto'>
): string | null {
  const chosen = preferences.project_colors[project.id]
  if (chosen) return chosen
  if (!preferences.project_colors_auto) return null
  return (
    PROJECT_COLOUR_PALETTE[
      hashName(project.name) % PROJECT_COLOUR_PALETTE.length
    ] ?? null
  )
}

import { useClientPreferences } from '@/hooks/useClientPreferences'
import { resolveProjectColour } from '@/lib/project-colors'

export function useProjectColour(project: { id: string; name: string }) {
  const { preferences } = useClientPreferences()
  return resolveProjectColour(project, preferences)
}

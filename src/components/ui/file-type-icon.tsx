import type { ReactNode } from 'react'
import { useClientPreferences } from '@/hooks/useClientPreferences'
import { resolveFileIconName } from '@/lib/file-icons'
import { cn } from '@/lib/utils'

const ICON_URLS = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../../assets/file-icons/*.svg', {
      query: '?url',
      import: 'default',
      eager: true,
    })
  ).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.svg'.length),
    url,
  ])
) as Record<string, string>

interface FileTypeIconProps {
  /** File or folder name (a path is accepted, only the last segment is used) */
  name: string
  isDirectory?: boolean
  isOpen?: boolean
  /** Size classes applied to the coloured icon (match the fallback's) */
  className?: string
  /** Icon rendered in the default "mono" style (current look) */
  fallback: ReactNode
}

/**
 * File/folder icon following the client `file_icon_style` preference:
 * "mono" renders `fallback` unchanged, "vscode" renders a coloured
 * Material Icon Theme icon of the same size.
 */
export function FileTypeIcon({
  name,
  isDirectory,
  isOpen,
  className,
  fallback,
}: FileTypeIconProps) {
  const { preferences } = useClientPreferences()
  if (preferences.file_icon_style !== 'vscode') return <>{fallback}</>

  const url = ICON_URLS[resolveFileIconName(name, { isDirectory, isOpen })]
  if (!url) return <>{fallback}</>

  return (
    <img
      src={url}
      alt=""
      aria-hidden
      draggable={false}
      className={cn('shrink-0 select-none', className)}
    />
  )
}

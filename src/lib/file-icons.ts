import { getFilename } from '@/lib/path-utils'
import {
  DEFAULT_FILE_ICON,
  DEFAULT_FOLDER_ICON,
  DEFAULT_FOLDER_OPEN_ICON,
  FILE_EXTENSION_ICONS,
  FILE_NAME_ICONS,
  FOLDER_NAME_ICONS,
} from '@/lib/file-icons.generated'

export interface FileIconOptions {
  isDirectory?: boolean
  isOpen?: boolean
}

/**
 * Resolves the Material icon name (file stem in src/assets/file-icons) for a
 * file or folder name/path. Order: exact file name (case-insensitive), then
 * extensions from longest compound (`d.ts`, `test.tsx`) to simple, then the
 * default file/folder icon.
 */
export function resolveFileIconName(
  nameOrPath: string,
  { isDirectory = false, isOpen = false }: FileIconOptions = {}
): string {
  const name = getFilename(nameOrPath.replace(/[\\/]+$/, '')).toLowerCase()

  if (isDirectory) {
    const pair = FOLDER_NAME_ICONS[name]
    if (pair) return isOpen ? pair[1] : pair[0]
    return isOpen ? DEFAULT_FOLDER_OPEN_ICON : DEFAULT_FOLDER_ICON
  }

  const byName = FILE_NAME_ICONS[name]
  if (byName) return byName

  const parts = name.split('.')
  for (let i = 1; i < parts.length; i++) {
    const icon = FILE_EXTENSION_ICONS[parts.slice(i).join('.')]
    if (icon) return icon
  }
  return DEFAULT_FILE_ICON
}

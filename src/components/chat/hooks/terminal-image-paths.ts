import { invoke } from '@/lib/transport'
import { toast } from 'sonner'

/**
 * Quote a path the way a native terminal does on file-drop, so Claude Code's
 * path detection still receives a single token. Bare path when it has no
 * whitespace (what Claude Code expects); POSIX single-quoted otherwise
 * (e.g. macOS "Application Support"). Always trailed by a space so multiple
 * dropped images stay separated.
 */
export function formatPathForPty(path: string): string {
  if (!/\s/.test(path)) return `${path} `
  return `'${path.replace(/'/g, `'\\''`)}' `
}

/** Write image file paths into a terminal's pty (Claude Code attaches them). */
export async function writePathsToTerminal(
  terminalId: string,
  paths: string[]
): Promise<void> {
  if (paths.length === 0) return
  const data = paths.map(formatPathForPty).join('')
  try {
    await invoke('terminal_write', { terminalId, data })
  } catch (error) {
    console.error('Failed to write image path to terminal:', error)
    toast.error('Failed to insert image into terminal', {
      description: String(error),
    })
  }
}

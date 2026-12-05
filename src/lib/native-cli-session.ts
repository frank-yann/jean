import type { Session } from '@/types/chat'
import type { CliBackend } from '@/types/preferences'

export type NativeTerminalBackend = 'claude' | 'codex' | 'opencode' | 'pi'

export interface NativeTerminalLaunch {
  backend: NativeTerminalBackend
  command: string
  args: string[]
}

export function isNativeTerminalBackend(
  backend: Session['backend']
): backend is NativeTerminalBackend {
  return (
    backend === 'claude' ||
    backend === 'codex' ||
    backend === 'opencode' ||
    backend === 'pi'
  )
}

export function getTerminalBackend(session: Session): Session['backend'] {
  const basename = session.terminal_command
    ?.trim()
    .split(/[\\/]/)
    .pop()
    ?.replace(/\.(exe|cmd)$/i, '')
  const backend = (Object.keys(NATIVE_CLI_COMMANDS) as CliBackend[]).find(
    name =>
      isNativeTerminalBackend(name) && NATIVE_CLI_COMMANDS[name] === basename
  )
  return backend ?? session.backend
}

export function getNativeSessionId(
  session: Session,
  backend = session.backend
): string | null {
  if (backend === 'claude') {
    return session.claude_session_id ?? null
  }
  if (backend === 'codex') {
    return session.codex_thread_id ?? null
  }
  if (backend === 'opencode') {
    return session.opencode_session_id ?? null
  }
  if (backend === 'pi') {
    return session.pi_session_id ?? null
  }
  return null
}

function stripClaudeSessionArgs(args: string[]): string[] {
  const result: string[] = []
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--resume' || arg === '-r' || arg === '--session-id') {
      index += 1
      continue
    }
    if (arg?.startsWith('--resume=') || arg?.startsWith('--session-id=')) {
      continue
    }
    if (arg) result.push(arg)
  }
  return result
}

function stripCodexSessionArgs(args: string[]): string[] {
  const resumeIndex = args.indexOf('resume')
  return resumeIndex >= 0 ? args.slice(0, resumeIndex) : [...args]
}

function stripOpenCodeSessionArgs(args: string[]): string[] {
  const result: string[] = []
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--session' || arg === '-s') {
      index += 1
      continue
    }
    if (arg === '--continue' || arg === '-c' || arg?.startsWith('--session=')) {
      continue
    }
    if (arg) result.push(arg)
  }
  return result
}

function stripPiSessionArgs(args: string[]): string[] {
  const result: string[] = []
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--session' || arg === '--session-id') {
      index += 1
      continue
    }
    if (
      arg === '--continue' ||
      arg === '-c' ||
      arg === '--resume' ||
      arg === '-r' ||
      arg?.startsWith('--session=') ||
      arg?.startsWith('--session-id=')
    ) {
      continue
    }
    if (arg) result.push(arg)
  }
  return result
}

export function buildNativeResumeArgs(
  backend: NativeTerminalBackend,
  nativeSessionId: string,
  persistedArgs: string[] = []
): string[] {
  if (backend === 'claude') {
    return [
      ...stripClaudeSessionArgs(persistedArgs),
      '--resume',
      nativeSessionId,
    ]
  }
  if (backend === 'codex') {
    return [...stripCodexSessionArgs(persistedArgs), 'resume', nativeSessionId]
  }
  if (backend === 'opencode') {
    return [
      ...stripOpenCodeSessionArgs(persistedArgs),
      '--session',
      nativeSessionId,
    ]
  }
  return [...stripPiSessionArgs(persistedArgs), '--session', nativeSessionId]
}

export function hasLegacyNativeResumeArgs(
  session: Session,
  backend = session.backend
): boolean {
  const args = session.terminal_command_args ?? []
  if (backend === 'claude') {
    return args.some(
      arg => arg === '--resume' || arg === '-r' || arg.startsWith('--resume=')
    )
  }
  if (backend === 'codex') {
    return args.includes('resume')
  }
  if (backend === 'opencode') {
    return args.some(
      arg => arg === '--session' || arg === '-s' || arg.startsWith('--session=')
    )
  }
  if (backend === 'pi') {
    return args.some(
      arg =>
        arg === '--session' ||
        arg === '--session-id' ||
        arg.startsWith('--session=') ||
        arg.startsWith('--session-id=')
    )
  }
  return false
}

export function getNativeTerminalResumeLaunch(
  session: Session
): NativeTerminalLaunch | null {
  const command = session.terminal_command
  if (!command) return null

  const backend = getTerminalBackend(session)
  if (!isNativeTerminalBackend(backend)) return null

  const nativeSessionId = getNativeSessionId(session, backend)
  if (nativeSessionId) {
    return {
      backend,
      command,
      args: buildNativeResumeArgs(
        backend,
        nativeSessionId,
        session.terminal_command_args ?? []
      ),
    }
  }

  if (hasLegacyNativeResumeArgs(session, backend)) {
    return {
      backend,
      command,
      args: session.terminal_command_args ?? [],
    }
  }

  return null
}

/** Command name for each backend CLI when Jean has no resolved binary path. */
export const NATIVE_CLI_COMMANDS: Record<CliBackend, string> = {
  codex: 'codex',
  claude: 'claude',
  opencode: 'opencode',
  cursor: 'cursor-agent',
  pi: 'pi',
  commandcode: 'commandcode',
  grok: 'grok',
  kimi: 'kimi',
  devin: 'devin',
  antigravity: 'antigravity',
  muse: 'muse',
}

/** Flags that start a native CLI without approval prompts (Full access). */
export const NATIVE_CLI_YOLO_ARGS: Partial<Record<CliBackend, string[]>> = {
  claude: ['--permission-mode', 'bypassPermissions'],
  codex: ['--dangerously-bypass-approvals-and-sandbox'],
  cursor: ['--yolo', '--sandbox', 'disabled'],
  grok: ['--always-approve', '--sandbox', 'off'],
  kimi: ['--yolo'],
  devin: ['--permission-mode', 'dangerous'],
  // https://continuumcode.ai/guides/antigravity-cli/
  antigravity: ['--mode', 'accept-edits', '--dangerously-skip-permissions'],
  muse: ['--yolo'],
}

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Guard for `vi.mock('@/services/chat', ...)`.
 *
 * A total mock (factory without `importOriginal`) makes every export the
 * component under test later starts using throw "No X export is defined on the
 * mock" as an unhandled error, which fails the whole run even when all tests
 * are green. Prefer `async importOriginal => ({ ...(await importOriginal()), ... })`.
 *
 * A total mock is only allowed for files listed below (importing the real
 * module pulls in modules these tests mock totally, e.g. @/lib/environment or
 * @tanstack/react-query), and every export the module under test imports
 * from '@/services/chat' must be present in the factory.
 */
const TOTAL_MOCK_ALLOWLIST = [
  'src/components/chat/hooks/useChatWindowEvents.test.ts',
  'src/components/command-palette/CommandPalette.test.tsx',
  'src/services/run-states.test.ts',
]

const ROOT = join(__dirname, '..', '..')
const MOCK_RE = /vi\.mock\(\s*['"]@\/services\/chat['"]/

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.test\.tsx?$/.test(name)) out.push(p)
  }
  return out
}

function mockBlock(src: string): string {
  const start = src.search(MOCK_RE)
  const end = src.indexOf('\n})', start)
  return src.slice(start, end === -1 ? undefined : end)
}

function chatImports(src: string): string[] {
  const names: string[] = []
  const re = /import\s*\{([^}]*)\}\s*from\s*'@\/services\/chat'/g
  for (const m of src.matchAll(re)) {
    for (const part of (m[1] ?? '').split(',')) {
      const n = part
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0]
      if (n) names.push(n)
    }
  }
  return names
}

function resolveLocal(testFile: string, spec: string): string | null {
  const base = join(dirname(testFile), spec)
  for (const ext of ['.ts', '.tsx', '/index.ts', '/index.tsx']) {
    if (existsSync(base + ext)) return base + ext
  }
  return null
}

const testFiles = walk(join(ROOT, 'src')).filter(f =>
  MOCK_RE.test(readFileSync(f, 'utf8'))
)
const totalMocks = testFiles.filter(
  f => !/importOriginal|importActual/.test(mockBlock(readFileSync(f, 'utf8')))
)

describe('@/services/chat test mocks', () => {
  it('only allowlisted files mock @/services/chat totally', () => {
    const rel = totalMocks.map(f => f.slice(ROOT.length + 1)).sort()
    expect(rel).toEqual([...TOTAL_MOCK_ALLOWLIST].sort())
  })

  it.each(totalMocks.map(f => [f.slice(ROOT.length + 1), f]))(
    'total mock in %s covers the chat exports used by the module under test',
    (_rel, file) => {
      const src = readFileSync(file as string, 'utf8')
      const block = mockBlock(src)
      const missing: string[] = []
      for (const m of src.matchAll(/from\s+'(\.\/[^']+)'/g)) {
        const target = resolveLocal(file as string, m[1] as string)
        if (!target) continue
        for (const name of chatImports(readFileSync(target, 'utf8'))) {
          if (!new RegExp(`\\b${name}\\b`).test(block)) missing.push(name)
        }
      }
      expect(missing).toEqual([])
    }
  )
})

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Guard for `vi.mock('@/services/chat' | '@/services/projects' |
 * '@/services/preferences', ...)`.
 *
 * A total mock (factory without `importOriginal`) makes every export the
 * component under test later starts using throw "No X export is defined on the
 * mock" as an unhandled error, which fails the whole run even when all tests
 * are green. Prefer `async importOriginal => ({ ...(await importOriginal()), ... })`
 * and, when the real module needs a module the test mocks totally, convert that
 * mock too (e.g. @/lib/environment, @/lib/remote-connections,
 * @tanstack/react-query) instead of keeping the service mock total.
 *
 * A total mock is only allowed for the files listed per service below, with the
 * precise cause in a comment next to the mock. For those files, every export
 * that the module under test, and the modules it imports (one level deeper),
 * import from the service must be present in the factory.
 *
 * Every list is currently empty: no total mock of these services remains.
 */
const SERVICES = ['chat', 'projects', 'preferences'] as const
type Service = (typeof SERVICES)[number]

const TOTAL_MOCK_ALLOWLIST: Record<Service, string[]> = {
  chat: [],
  projects: [],
  preferences: [],
}

/** How many import levels below the module under test are checked. */
const DEPTH = 2

const ROOT = join(__dirname, '..', '..')

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.test\.tsx?$/.test(name)) out.push(p)
  }
  return out
}

const mockRe = (service: Service) =>
  new RegExp(`vi\\.mock\\(\\s*['"]@/services/${service}['"]`)

function mockBlock(src: string, service: Service): string {
  const start = src.search(mockRe(service))
  const end = src.indexOf('\n})', start)
  return src.slice(start, end === -1 ? undefined : end)
}

function serviceImports(src: string, service: Service): string[] {
  const names: string[] = []
  const re = new RegExp(
    `import\\s*\\{([^}]*)\\}\\s*from\\s*'@/services/${service}'`,
    'g'
  )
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

function resolveSpec(fromFile: string, spec: string): string | null {
  const base = spec.startsWith('@/')
    ? join(ROOT, 'src', spec.slice(2))
    : join(dirname(fromFile), spec)
  for (const ext of ['.ts', '.tsx', '/index.ts', '/index.tsx']) {
    if (existsSync(base + ext)) return base + ext
  }
  return null
}

/** Local modules (`./x`, `../x`, `@/x`) reachable from `file`, up to `depth`. */
function reachable(file: string, depth: number, seen = new Set<string>()) {
  if (depth === 0) return seen
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(/from\s+'((?:\.{1,2}\/|@\/)[^']+)'/g)) {
    const target = resolveSpec(file, m[1] as string)
    if (!target || seen.has(target) || /\.test\.tsx?$/.test(target)) continue
    seen.add(target)
    reachable(target, depth - 1, seen)
  }
  return seen
}

const allTests = walk(join(ROOT, 'src'))
const rel = (f: string) => f.slice(ROOT.length + 1)

describe.each(SERVICES)('@/services/%s test mocks', service => {
  const files = allTests.filter(f =>
    mockRe(service).test(readFileSync(f, 'utf8'))
  )
  const totalMocks = files.filter(
    f =>
      !/importOriginal|importActual/.test(
        mockBlock(readFileSync(f, 'utf8'), service)
      )
  )

  it('only allowlisted files mock the service totally', () => {
    expect(totalMocks.map(rel).sort()).toEqual(
      [...TOTAL_MOCK_ALLOWLIST[service]].sort()
    )
  })

  it('total mocks cover the exports used by the module under test and its imports', () => {
    const missing: string[] = []
    for (const file of totalMocks) {
      const block = mockBlock(readFileSync(file, 'utf8'), service)
      for (const target of reachable(file, DEPTH)) {
        for (const name of serviceImports(
          readFileSync(target, 'utf8'),
          service
        )) {
          if (!new RegExp(`\\b${name}\\b`).test(block)) {
            missing.push(`${rel(file)}: ${name} (used by ${rel(target)})`)
          }
        }
      }
    }
    expect(missing).toEqual([])
  })
})

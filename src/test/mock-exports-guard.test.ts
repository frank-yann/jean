import {
  readdirSync,
  readFileSync,
  statSync,
  existsSync,
  writeFileSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * General guard for every `vi.mock('@/…', factory)` of the suite.
 *
 * A total mock (factory without `importOriginal` / `importActual`) makes every
 * export that the code under test later starts using throw "No X export is
 * defined on the mock" as an unhandled error, which fails the whole run even
 * when all tests are green.
 *
 * For each total mock of an `@/…` module, in every test file, this guard checks
 * that each value export imported from that module by the test file, by the
 * modules it imports (level 1) and by their own imports (level 2) is present in
 * the factory. No list to maintain: a new import of a missing export fails here
 * with the file, the mocked module and the importing file. Level 1 (test file
 * and its direct imports) is strict; level 2 is a ratchet against a baseline.
 *
 * Automocks (`vi.mock('@/x')` without factory) and partial mocks
 * (`importOriginal` / `importActual`) are not checked: they keep every export.
 * Factories that cannot be read statically (not an inline function) are listed
 * in NOT_ANALYSABLE with the cause.
 */
const DEPTH_STRICT = 1
const DEPTH_DEEP = 2
const BASELINE = join(__dirname, 'mock-exports-guard.baseline.json')
const NOT_ANALYSABLE: Record<string, string> = {}

const ROOT = join(__dirname, '..', '..')
const SRC = join(ROOT, 'src')
const rel = (f: string) => f.slice(ROOT.length + 1)

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.test\.tsx?$/.test(name)) out.push(p)
  }
  return out
}

function resolveSpec(fromFile: string, spec: string): string | null {
  const base = spec.startsWith('@/')
    ? join(SRC, spec.slice(2))
    : join(dirname(fromFile), spec)
  for (const ext of ['.ts', '.tsx', '/index.ts', '/index.tsx']) {
    if (existsSync(base + ext)) return base + ext
  }
  return null
}

/** Source of the `vi.mock(...)` call starting at `start` (balanced parens). */
function callSource(src: string, start: number): string {
  let depth = 0
  let quote: string | null = null
  for (let i = src.indexOf('(', start); i < src.length; i++) {
    const c = src[i] as string
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = null
    } else if (c === "'" || c === '"' || c === '`') quote = c
    else if (c === '/' && src[i + 1] === '/') i = src.indexOf('\n', i) - 1
    else if (c === '(') depth++
    else if (c === ')' && --depth === 0) return src.slice(start, i + 1)
  }
  return src.slice(start)
}

interface TotalMock {
  file: string
  spec: string
  target: string
  block: string
  analysable: boolean
}

function totalMocks(file: string): TotalMock[] {
  const src = readFileSync(file, 'utf8')
  const out: TotalMock[] = []
  for (const m of src.matchAll(/vi\.mock\(\s*(['"])(@\/[^'"]+)\1/g)) {
    const block = callSource(src, m.index as number)
    const rest = block.slice(m[0].length).replace(/^\s*,\s*/, '')
    if (rest.startsWith(')') || rest === '') continue // automock
    if (/importOriginal|importActual/.test(block)) continue // partial
    const target = resolveSpec(file, m[2] as string)
    if (!target) continue
    out.push({
      file,
      spec: m[2] as string,
      target,
      block,
      analysable: /^(async\s*)?\(\s*\)\s*=>/.test(rest),
    })
  }
  return out
}

/** Value names imported from `target` by `src` (type imports ignored). */
function importedFrom(file: string, target: string): string[] {
  const src = readFileSync(file, 'utf8')
  const names: string[] = []
  for (const m of src.matchAll(
    /import\s+(?!type\b)([^'";]*?)\s*from\s*'([^']+)'/g
  )) {
    if (resolveSpec(file, m[2] as string) !== target) continue
    const braces = /\{([^}]*)\}/.exec(m[1] as string)
    for (const part of (braces?.[1] ?? '').split(',')) {
      const n = part
        .trim()
        .split(/\s+as\s+/)[0]
        ?.trim()
      if (n && !/^type\s/.test(n)) names.push(n)
    }
    if (/^[\w$]+\s*(,|$)/.test((m[1] as string).trim())) names.push('default')
  }
  return names
}

/** Local modules reachable from `file`, up to `depth` import levels. */
function reachable(
  file: string,
  depth: number,
  stop: Set<string>,
  seen = new Set<string>()
) {
  if (depth === 0) return seen
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(/from\s+'((?:\.{1,2}\/|@\/)[^']+)'/g)) {
    const t = resolveSpec(file, m[1] as string)
    if (!t || seen.has(t) || /\.test\.tsx?$/.test(t)) continue
    seen.add(t)
    // A module replaced by a total mock or an automock never runs its real
    // imports: do not look behind it.
    if (!stop.has(t)) reachable(t, depth - 1, stop, seen)
  }
  return seen
}

/** Modules the test file replaces entirely (total mock or automock). */
function replacedModules(file: string): Set<string> {
  const src = readFileSync(file, 'utf8')
  const out = new Set<string>()
  for (const m of src.matchAll(/vi\.mock\(\s*(['"])([^'"]+)\1/g)) {
    const call = callSource(src, m.index as number)
    if (/importOriginal|importActual/.test(call)) continue
    const t = resolveSpec(file, m[2] as string)
    if (t) out.add(t)
  }
  return out
}

/** Names missing from the factory of `mock`, with the file that imports them. */
function missingExports(mock: TotalMock, depth: number): string[] {
  const missing: string[] = []
  const replaced = replacedModules(mock.file)
  const importers = [mock.file, ...reachable(mock.file, depth, replaced)]
  for (const importer of importers) {
    // A replaced module never runs: its own imports are not used at runtime.
    if (replaced.has(importer)) continue
    for (const name of importedFrom(importer, mock.target)) {
      const present =
        name === 'default'
          ? /\bdefault\b/.test(mock.block)
          : new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(mock.block)
      if (!present) {
        missing.push(
          `${rel(mock.file)}: vi.mock('${mock.spec}') lacks "${name}" (imported by ${rel(importer)})`
        )
      }
    }
  }
  return missing
}

const mocks = walk(SRC).flatMap(totalMocks)
const analysable = mocks.filter(m => m.analysable)

describe('vi.mock("@/…") total mocks', () => {
  it('finds the total mocks of the suite', () => {
    expect(mocks.length).toBeGreaterThan(100)
  })

  it('only unreadable factories are skipped, and each one is documented', () => {
    const skipped = mocks
      .filter(m => !m.analysable)
      .map(m => `${rel(m.file)}::${m.spec}`)
      .sort()
    expect(skipped).toEqual(Object.keys(NOT_ANALYSABLE).sort())
  })

  it('every export imported from a mocked module by the test file or its direct imports exists in its factory', () => {
    const missing = analysable.flatMap(m => missingExports(m, DEPTH_STRICT))
    expect(missing).toEqual([])
  })

  // Level 2 (imports of the imports) is a ratchet: the existing gaps are
  // recorded in mock-exports-guard.baseline.json (they are never reached at
  // runtime today), any new gap fails, and a fixed gap must leave the file.
  // Regenerate with UPDATE_MOCK_GUARD_BASELINE=1.
  it('level-2 gaps match the recorded baseline (no new gap, no stale entry)', () => {
    const strict = new Set(
      analysable.flatMap(m => missingExports(m, DEPTH_STRICT))
    )
    const deep = [
      ...new Set(
        analysable
          .flatMap(m => missingExports(m, DEPTH_DEEP))
          .filter(x => !strict.has(x))
      ),
    ].sort()
    if (process.env.UPDATE_MOCK_GUARD_BASELINE) {
      writeFileSync(BASELINE, JSON.stringify(deep, null, 2) + '\n')
    }
    const recorded = JSON.parse(readFileSync(BASELINE, 'utf8')) as string[]
    expect({
      newGaps: deep.filter(x => !recorded.includes(x)),
      staleEntries: recorded.filter(x => !deep.includes(x)),
    }).toEqual({ newGaps: [], staleEntries: [] })
  })

  it('reports the number of verified mocks', () => {
    console.info(
      `mock-exports-guard: ${analysable.length} total mocks verified`
    )
    expect(analysable.length).toBeGreaterThan(100)
  })
})

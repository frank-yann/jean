import { describe, it, expect } from 'vitest'
import { resolveFileIconName } from './file-icons'

describe('resolveFileIconName', () => {
  it('matches exact file names case-insensitively', () => {
    expect(resolveFileIconName('package.json')).toBe('nodejs')
    expect(resolveFileIconName('Dockerfile')).toBe('docker')
    expect(resolveFileIconName('README.md')).toBe('readme')
    expect(resolveFileIconName('/repo/.gitignore')).toBe('git')
  })

  it('prefers compound extensions over the simple one', () => {
    expect(resolveFileIconName('src/types/api.d.ts')).toBe('typescript-def')
    expect(resolveFileIconName('Button.test.tsx')).toBe('test-jsx')
    expect(resolveFileIconName('Button.tsx')).toBe('react_ts')
  })

  it('falls back to the simple extension', () => {
    expect(resolveFileIconName('main.RS')).toBe('rust')
    expect(resolveFileIconName('C:\\docs\\report.pdf')).toBe('pdf')
    expect(resolveFileIconName('.env')).toBe('tune')
  })

  it('resolves folders, open or closed', () => {
    expect(resolveFileIconName('src', { isDirectory: true })).toBe('folder-src')
    expect(
      resolveFileIconName('Components/', { isDirectory: true, isOpen: true })
    ).toBe('folder-components-open')
  })

  it('returns default icons when nothing matches', () => {
    expect(resolveFileIconName('notes.unknownext')).toBe('file')
    expect(resolveFileIconName('Makefile2')).toBe('file')
    expect(resolveFileIconName('random', { isDirectory: true })).toBe('folder')
    expect(
      resolveFileIconName('random', { isDirectory: true, isOpen: true })
    ).toBe('folder-open')
  })
})

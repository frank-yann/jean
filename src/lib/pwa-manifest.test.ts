import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../..')
const html = readFileSync(resolve(root, 'index.html'), 'utf8')
const manifest = JSON.parse(
  readFileSync(resolve(root, 'public/manifest.webmanifest'), 'utf8')
) as {
  display: string
  start_url: string
  scope: string
  name: string
  icons: { src: string; sizes: string; purpose?: string }[]
}

describe('PWA manifest', () => {
  it('is linked from index.html with the iOS standalone tags', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest"')
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"')
    expect(html).toContain('rel="apple-touch-icon"')
    expect(html).toContain('name="apple-mobile-web-app-status-bar-style"')
  })

  it('is installable as a standalone app', () => {
    expect(manifest.name).toBe('Jean')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
  })

  it('declares 192 and 512 icons plus a maskable one, all present in public/', () => {
    const sizes = manifest.icons.map(icon => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    expect(manifest.icons.some(icon => icon.purpose === 'maskable')).toBe(true)
    for (const icon of manifest.icons) {
      const file = icon.src.split('?')[0] ?? ''
      expect(existsSync(resolve(root, 'public', file.slice(1)))).toBe(true)
    }
  })
})

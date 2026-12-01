import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('MainWindow header integration', () => {
  it('extends desktop panels and separators behind the title bar', () => {
    const source = readFileSync('src/components/layout/MainWindow.tsx', 'utf8')

    expect(source).toContain('<div className="flex flex-1 overflow-hidden">')
    expect(
      source.match(
        /className="h-full overflow-hidden bg-sidebar pt-\[calc\(2rem\+var\(--safe-area-top\)\)\]"/g
      )
    ).toHaveLength(2)
    expect(source).toContain(
      'className="flex min-w-0 flex-1 flex-col overflow-hidden pt-[calc(2rem+var(--safe-area-top))]"'
    )
  })

  it('lets the underlying panel backgrounds and borders show through the title bar', () => {
    const source = readFileSync('src/components/titlebar/TitleBar.tsx', 'utf8')

    expect(source).toContain("'bg-transparent md:px-2'")
    expect(source).not.toContain("'bg-background/80 md:px-2'")
  })

  it('keeps the title bar and the content below the iPhone safe-area inset', () => {
    const titleBar = readFileSync(
      'src/components/titlebar/TitleBar.tsx',
      'utf8'
    )
    expect(titleBar).toContain('h-[calc(2rem+var(--safe-area-top))]')
    expect(titleBar).toContain('pt-[var(--safe-area-top)]')
  })
})

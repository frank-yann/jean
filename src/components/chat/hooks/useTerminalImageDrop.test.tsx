import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveImageFileToDisk } from '../attachment-processing'
import { writePathsToTerminal } from './terminal-image-paths'
import { useTerminalImageDrop } from './useTerminalImageDrop'

vi.mock('../attachment-processing', async importOriginal => ({
  ...(await importOriginal<typeof import('../attachment-processing')>()),
  saveImageFileToDisk: vi.fn(),
}))

vi.mock('./terminal-image-paths', () => ({
  formatPathForPty: vi.fn(),
  writePathsToTerminal: vi.fn(),
}))

function pasteIntoTerminal(clipboardData: {
  files: File[]
  items: Pick<DataTransferItem, 'kind' | 'getAsFile'>[]
}) {
  const onPaste = vi.fn()
  function Terminal() {
    const { onPasteCapture } = useTerminalImageDrop('terminal-1')
    return (
      <div onPasteCapture={onPasteCapture}>
        <textarea aria-label="Terminal input" onPaste={onPaste} />
      </div>
    )
  }

  render(<Terminal />)
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: clipboardData })
  const preventDefault = vi.spyOn(event, 'preventDefault')
  fireEvent(screen.getByRole('textbox'), event)
  return { onPaste, preventDefault }
}

describe('terminal image paste', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each(['files', 'items'] as const)(
    'saves an image from clipboard %s and writes its path before xterm handles paste',
    async source => {
      const file = new File(['image'], 'image.png', { type: 'image/png' })
      vi.mocked(saveImageFileToDisk).mockResolvedValue('/tmp/image.png')

      const { onPaste, preventDefault } = pasteIntoTerminal({
        files: source === 'files' ? [file] : [],
        items: [
          { kind: 'string', getAsFile: () => null },
          ...(source === 'items'
            ? [{ kind: 'file', getAsFile: () => file }]
            : []),
        ],
      })

      expect(preventDefault).toHaveBeenCalledOnce()
      expect(onPaste).not.toHaveBeenCalled()
      expect(saveImageFileToDisk).toHaveBeenCalledExactlyOnceWith(
        file,
        'terminal-1'
      )
      await waitFor(() => {
        expect(writePathsToTerminal).toHaveBeenCalledExactlyOnceWith(
          'terminal-1',
          ['/tmp/image.png']
        )
      })
      expect(saveImageFileToDisk).toHaveBeenCalledBefore(
        vi.mocked(writePathsToTerminal)
      )
    }
  )

  it('lets text-only paste reach the terminal input', () => {
    const { onPaste, preventDefault } = pasteIntoTerminal({
      files: [],
      items: [{ kind: 'string', getAsFile: () => null }],
    })

    expect(onPaste).toHaveBeenCalledOnce()
    expect(preventDefault).not.toHaveBeenCalled()
    expect(saveImageFileToDisk).not.toHaveBeenCalled()
    expect(writePathsToTerminal).not.toHaveBeenCalled()
  })
})

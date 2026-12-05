import { useCallback, useState } from 'react'
import type { ClipboardEvent, DragEvent as ReactDragEvent } from 'react'
import { toast } from 'sonner'
import { dragHasFiles } from '@/lib/drag-drop-utils'
import {
  classifyAttachmentFile,
  saveImageFileToDisk,
} from '../attachment-processing'
import { writePathsToTerminal } from './terminal-image-paths'

export { formatPathForPty, writePathsToTerminal } from './terminal-image-paths'

function isTerminalImage(file: File): boolean {
  return (
    classifyAttachmentFile(file) === 'raster' ||
    file.name.toLowerCase().endsWith('.svg')
  )
}

interface TerminalImageDropHandlers {
  onDragOver: (event: ReactDragEvent<HTMLElement>) => void
  onDragLeave: (event: ReactDragEvent<HTMLElement>) => void
  onDrop: (event: ReactDragEvent<HTMLElement>) => void
}

interface UseTerminalImageDropResult {
  /** True while image files are dragged over the terminal area */
  isDraggingImage: boolean
  dropHandlers: TerminalImageDropHandlers
  onPasteCapture: (event: ClipboardEvent<HTMLElement>) => void
}

/**
 * Handle image files dropped or pasted onto a terminal: save each to disk and write its
 * absolute path into the pty (stdin), mirroring how a native terminal inserts a
 * dropped file's path. Claude Code CLI then attaches the image automatically.
 *
 * Stops propagation so the global drop net and the chat image-drop handler do
 * not also act on the same drop.
 */
export function useTerminalImageDrop(
  terminalId: string
): UseTerminalImageDropResult {
  const [isDraggingImage, setIsDraggingImage] = useState(false)

  const onDragOver = useCallback((event: ReactDragEvent<HTMLElement>) => {
    if (!dragHasFiles(event.dataTransfer)) return
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'copy'
    setIsDraggingImage(true)
  }, [])

  const onDragLeave = useCallback((event: ReactDragEvent<HTMLElement>) => {
    // Ignore leave events that move to a child of the terminal area
    const next = event.relatedTarget as Node | null
    if (next && event.currentTarget.contains(next)) return
    setIsDraggingImage(false)
  }, [])

  const insertImages = useCallback(
    async (imageFiles: File[]) => {
      const saved = await Promise.all(
        imageFiles.map(file => saveImageFileToDisk(file, terminalId))
      )
      await writePathsToTerminal(terminalId, saved.filter(Boolean) as string[])
    },
    [terminalId]
  )

  const onDrop = useCallback(
    async (event: ReactDragEvent<HTMLElement>) => {
      if (!dragHasFiles(event.dataTransfer)) return
      event.preventDefault()
      event.stopPropagation()
      setIsDraggingImage(false)

      const files = Array.from(event.dataTransfer.files)
      if (files.length === 0) return

      const imageFiles = files.filter(isTerminalImage)
      if (imageFiles.length === 0) {
        toast.error('No image detected', {
          description: 'Only PNG, JPEG, GIF, WebP, SVG files are accepted',
        })
        return
      }

      await insertImages(imageFiles)
    },
    [insertImages]
  )

  const onPasteCapture = useCallback(
    async (event: ClipboardEvent<HTMLElement>) => {
      const { files, items } = event.clipboardData
      let imageFiles = Array.from(files ?? []).filter(isTerminalImage)
      if (imageFiles.length === 0) {
        imageFiles = Array.from(items ?? [])
          .filter(item => item.kind === 'file')
          .map(item => item.getAsFile())
          .filter((file): file is File => file !== null && isTerminalImage(file))
      }
      if (imageFiles.length === 0) return

      // When the clipboard contains both text and images, insert only images.
      event.preventDefault()
      event.stopPropagation()
      await insertImages(imageFiles)
    },
    [insertImages]
  )

  return {
    isDraggingImage,
    dropHandlers: { onDragOver, onDragLeave, onDrop },
    onPasteCapture,
  }
}

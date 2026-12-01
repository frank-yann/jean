import DOMPurify from 'dompurify'

/** Document kinds that get a read-only rendered preview instead of a text view. */
export type DocumentPreviewKind = 'pdf' | 'html' | 'xlsx' | 'docx'

/** Hard cap on the bytes we try to render client-side (backend caps at 10MB). */
export const MAX_DOCUMENT_PREVIEW_BYTES = 10 * 1024 * 1024
/** Rendering caps for spreadsheets so a huge sheet cannot freeze the UI. */
export const MAX_SHEET_ROWS = 1000
export const MAX_SHEET_COLUMNS = 50

const EXTENSION_KINDS: Record<string, DocumentPreviewKind> = {
  pdf: 'pdf',
  html: 'html',
  htm: 'html',
  xlsx: 'xlsx',
  docx: 'docx',
}

export function getDocumentPreviewKind(
  filename: string | null | undefined
): DocumentPreviewKind | null {
  if (!filename) return null
  const match = /\.([a-z0-9]+)$/i.exec(filename)
  if (!match?.[1]) return null
  return EXTENSION_KINDS[match[1].toLowerCase()] ?? null
}

export function base64ToBytes(data: string): Uint8Array<ArrayBuffer> {
  const binary = atob(data)
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function assertPreviewSize(byteLength: number): void {
  if (byteLength > MAX_DOCUMENT_PREVIEW_BYTES) {
    throw new Error(
      `File too large to preview: ${byteLength} bytes (max ${MAX_DOCUMENT_PREVIEW_BYTES} bytes)`
    )
  }
}

/**
 * Content-Security-Policy injected in HTML previews: no script, no network,
 * only inline styles and data: images.
 */
export const HTML_PREVIEW_CSP =
  "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"

/**
 * Build the srcdoc of the HTML preview iframe. The iframe is also rendered
 * with an empty `sandbox` attribute (no scripts, no same-origin, no forms).
 */
export function buildSandboxedHtmlDocument(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${HTML_PREVIEW_CSP}">`
  return `<!doctype html><html><head>${meta}</head><body>${html}</body></html>`
}

export interface SheetPreview {
  name: string
  rows: string[][]
  totalRows: number
  totalColumns: number
  truncated: boolean
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value)
}

export async function parseXlsxSheets(
  bytes: Uint8Array<ArrayBuffer>
): Promise<SheetPreview[]> {
  assertPreviewSize(bytes.byteLength)
  const { default: readExcelFile } = await import('read-excel-file/universal')
  const sheets = (await readExcelFile(new Blob([bytes]))) as unknown as {
    sheet: string
    data: unknown[][]
  }[]
  return sheets.map(({ sheet, data }) => {
    const totalColumns = data.reduce((max, row) => Math.max(max, row.length), 0)
    const rows = data
      .slice(0, MAX_SHEET_ROWS)
      .map(row => row.slice(0, MAX_SHEET_COLUMNS).map(cellToString))
    return {
      name: sheet,
      rows,
      totalRows: data.length,
      totalColumns,
      truncated:
        data.length > MAX_SHEET_ROWS || totalColumns > MAX_SHEET_COLUMNS,
    }
  })
}

/** Convert a .docx to sanitized HTML (images inlined as data: URIs). */
export async function parseDocxToHtml(
  bytes: Uint8Array<ArrayBuffer>
): Promise<string> {
  assertPreviewSize(bytes.byteLength)
  const mammoth = await import('mammoth')
  const { value } = await mammoth.convertToHtml({
    arrayBuffer: bytes.buffer,
  })
  return DOMPurify.sanitize(value, { USE_PROFILES: { html: true } })
}

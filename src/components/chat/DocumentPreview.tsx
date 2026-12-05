import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Loader2 } from '@/components/icons/reicon'
import {
  base64ToBytes,
  assertPreviewSize,
  buildSandboxedHtmlDocument,
  parseDocxToHtml,
  parseXlsxSheets,
  type DocumentPreviewKind,
  type SheetPreview,
} from '@/lib/document-preview'
import { cn } from '@/lib/utils'

interface DocumentPreviewProps {
  kind: DocumentPreviewKind
  /** Base64 payload returned by `read_file_base64`. */
  data: string
  filename?: string
}

function PreviewError({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 py-4 px-3 bg-destructive/10 text-destructive rounded-md">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span className="text-sm break-words">{message}</span>
    </div>
  )
}

function PdfPreview({ data, filename }: { data: string; filename?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let objectUrl: string | null = null
    try {
      const bytes = base64ToBytes(data)
      assertPreviewSize(bytes.byteLength)
      objectUrl = URL.createObjectURL(
        new Blob([bytes], { type: 'application/pdf' })
      )
      setUrl(objectUrl)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [data])

  if (error) return <PreviewError message={error} />
  if (!url) return null
  return (
    <iframe
      src={url}
      title={filename ?? 'PDF preview'}
      data-testid="document-preview-pdf"
      className="h-[calc(85vh-8rem)] w-full rounded-md border bg-white"
    />
  )
}

function HtmlPreview({ data, filename }: { data: string; filename?: string }) {
  const result = useMemo(() => {
    try {
      const bytes = base64ToBytes(data)
      assertPreviewSize(bytes.byteLength)
      const html = new TextDecoder().decode(bytes)
      return { srcDoc: buildSandboxedHtmlDocument(html), error: null }
    } catch (err) {
      return {
        srcDoc: null,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [data])

  if (result.error) return <PreviewError message={result.error} />
  return (
    <iframe
      // Empty sandbox: no scripts, no same-origin access, no forms, no popups.
      sandbox=""
      referrerPolicy="no-referrer"
      srcDoc={result.srcDoc ?? ''}
      title={filename ?? 'HTML preview'}
      data-testid="document-preview-html"
      className="h-[calc(85vh-8rem)] w-full rounded-md border bg-white"
    />
  )
}

function SheetTable({ sheet }: { sheet: SheetPreview }) {
  return (
    <div className="space-y-2">
      <div className="overflow-auto rounded-md border max-h-[calc(85vh-12rem)]">
        <table className="text-xs border-collapse">
          <tbody>
            {sheet.rows.map((row, r) => (
              // Rows are static, read-only content: index keys are stable.
              <tr key={r} className={r === 0 ? 'bg-muted font-medium' : ''}>
                {row.map((cell, c) => (
                  <td
                    key={c}
                    className="border border-border px-2 py-1 whitespace-pre align-top select-text"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet.truncated && (
        <p className="text-xs text-muted-foreground">
          Showing first {sheet.rows.length} of {sheet.totalRows} rows and up to{' '}
          {Math.min(sheet.totalColumns, 50)} of {sheet.totalColumns} columns.
        </p>
      )}
    </div>
  )
}

function XlsxPreview({ data }: { data: string }) {
  const [sheets, setSheets] = useState<SheetPreview[] | null>(null)
  const [active, setActive] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setSheets(null)
    setError(null)
    setActive(0)
    parseXlsxSheets(base64ToBytes(data))
      .then(result => {
        if (!cancelled) setSheets(result)
      })
      .catch(err => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [data])

  if (error)
    return <PreviewError message={`Cannot read spreadsheet: ${error}`} />
  if (!sheets) return <PreviewLoading label="Reading spreadsheet…" />
  const sheet = sheets[active] ?? sheets[0]
  if (!sheet) return <PreviewError message="The spreadsheet has no sheet." />
  return (
    <div className="space-y-2" data-testid="document-preview-xlsx">
      {sheets.length > 1 && (
        <div className="flex flex-wrap gap-1" role="tablist">
          {sheets.map((s, i) => (
            <button
              key={`${s.name}:${i}`}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={cn(
                'rounded-md border px-2 py-1 text-xs',
                i === active
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      <SheetTable sheet={sheet} />
    </div>
  )
}

function DocxPreview({ data }: { data: string }) {
  const [html, setHtml] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setHtml(null)
    setError(null)
    parseDocxToHtml(base64ToBytes(data))
      .then(result => {
        if (!cancelled) setHtml(result)
      })
      .catch(err => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [data])

  if (error) return <PreviewError message={`Cannot read document: ${error}`} />
  if (html === null) return <PreviewLoading label="Reading document…" />
  return (
    <div
      data-testid="document-preview-docx"
      className="docx-preview p-3 text-sm select-text break-words [overflow-wrap:anywhere] [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-semibold [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_table]:border-collapse [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_img]:max-w-full"
      // Sanitized with DOMPurify in parseDocxToHtml.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function PreviewLoading({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center py-8 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin mr-2" />
      {label}
    </div>
  )
}

/** Read-only rendered preview of PDF, HTML, XLSX and DOCX files. */
export function DocumentPreview({
  kind,
  data,
  filename,
}: DocumentPreviewProps) {
  switch (kind) {
    case 'pdf':
      return <PdfPreview data={data} filename={filename} />
    case 'html':
      return <HtmlPreview data={data} filename={filename} />
    case 'xlsx':
      return <XlsxPreview data={data} />
    case 'docx':
      return <DocxPreview data={data} />
  }
}

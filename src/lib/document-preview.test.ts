import { describe, expect, it } from 'vitest'
import {
  MAX_DOCUMENT_PREVIEW_BYTES,
  assertPreviewSize,
  base64ToBytes,
  buildSandboxedHtmlDocument,
  getDocumentPreviewKind,
  HTML_PREVIEW_CSP,
} from './document-preview'

describe('getDocumentPreviewKind', () => {
  it('maps supported extensions case-insensitively', () => {
    expect(getDocumentPreviewKind('/a/b/report.PDF')).toBe('pdf')
    expect(getDocumentPreviewKind('page.html')).toBe('html')
    expect(getDocumentPreviewKind('page.htm')).toBe('html')
    expect(getDocumentPreviewKind('data.xlsx')).toBe('xlsx')
    expect(getDocumentPreviewKind('letter.docx')).toBe('docx')
  })

  it('ignores other files', () => {
    expect(getDocumentPreviewKind('main.rs')).toBeNull()
    expect(getDocumentPreviewKind('old.doc')).toBeNull()
    expect(getDocumentPreviewKind('xlsx')).toBeNull()
    expect(getDocumentPreviewKind(null)).toBeNull()
  })
})

describe('sandboxed html', () => {
  it('injects a CSP forbidding scripts and network', () => {
    const doc = buildSandboxedHtmlDocument('<script>alert(1)</script><p>x</p>')
    expect(doc).toContain(HTML_PREVIEW_CSP)
    expect(HTML_PREVIEW_CSP).toContain("default-src 'none'")
    expect(HTML_PREVIEW_CSP).not.toContain('script-src')
    expect(doc.indexOf('Content-Security-Policy')).toBeLessThan(
      doc.indexOf('<script>')
    )
  })
})

describe('size and base64', () => {
  it('decodes base64', () => {
    expect(Array.from(base64ToBytes(btoa('abc')))).toEqual([97, 98, 99])
  })

  it('rejects oversized payloads', () => {
    expect(() => assertPreviewSize(MAX_DOCUMENT_PREVIEW_BYTES)).not.toThrow()
    expect(() => assertPreviewSize(MAX_DOCUMENT_PREVIEW_BYTES + 1)).toThrow(
      /too large/
    )
  })
})

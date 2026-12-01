import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@/test/test-utils'
import { DocumentPreview } from './DocumentPreview'

const b64 = (s: string) => btoa(s)

describe('DocumentPreview', () => {
  it('renders html inside an empty-sandbox iframe with CSP', () => {
    render(
      <DocumentPreview
        kind="html"
        data={b64('<h1>Hello</h1><script>1</script>')}
        filename="a.html"
      />
    )
    const frame = screen.getByTestId('document-preview-html')
    expect(frame.getAttribute('sandbox')).toBe('')
    expect(frame.getAttribute('srcdoc')).toContain('Content-Security-Policy')
    expect(frame.getAttribute('srcdoc')).toContain('<h1>Hello</h1>')
  })

  it('shows an error for an invalid xlsx', async () => {
    render(<DocumentPreview kind="xlsx" data={b64('not a zip')} />)
    await waitFor(() =>
      expect(screen.getByText(/Cannot read spreadsheet/)).toBeTruthy()
    )
  })

  it('shows an error for an invalid docx', async () => {
    render(<DocumentPreview kind="docx" data={b64('not a zip')} />)
    await waitFor(() =>
      expect(screen.getByText(/Cannot read document/)).toBeTruthy()
    )
  })
})

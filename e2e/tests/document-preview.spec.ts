import { test, expect } from '../fixtures/tauri-mock'
import { PDF_BASE64, XLSX_BASE64 } from '../fixtures/document-preview-files'

/** Opens the global file viewer the way the app does (ui-store action). */
async function openFileViewer(
  page: import('@playwright/test').Page,
  path: string
) {
  await page.evaluate(async filePath => {
    const mod = await import('/src/store/ui-store.ts')
    mod.useUIStore.getState().setViewingFilePath(filePath)
  }, path)
}

test.describe('Document preview', () => {
  test.describe('PDF', () => {
    test.use({
      responseOverrides: {
        read_file_base64: {
          mimeType: 'application/pdf',
          data: PDF_BASE64,
          size: 200,
        },
      },
    })

    test('renders a PDF in an iframe backed by a PDF blob', async ({
      mockPage,
    }) => {
      await expect(mockPage.getByText('Test Project')).toBeVisible({
        timeout: 5000,
      })
      await openFileViewer(mockPage, '/tmp/report.pdf')

      const frame = mockPage.getByTestId('document-preview-pdf')
      await expect(frame).toBeVisible({ timeout: 5000 })
      const src = await frame.getAttribute('src')
      expect(src).toMatch(/^blob:/)

      const blobInfo = await mockPage.evaluate(async url => {
        const blob = await (await fetch(url)).blob()
        return { type: blob.type, head: await blob.slice(0, 5).text() }
      }, src as string)
      expect(blobInfo).toEqual({ type: 'application/pdf', head: '%PDF-' })
    })
  })

  test.describe('XLSX', () => {
    test.use({
      responseOverrides: {
        read_file_base64: {
          mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          data: XLSX_BASE64,
          size: 1598,
        },
      },
    })

    test('renders spreadsheet cells as a table', async ({ mockPage }) => {
      await expect(mockPage.getByText('Test Project')).toBeVisible({
        timeout: 5000,
      })
      await openFileViewer(mockPage, '/tmp/budget.xlsx')

      const preview = mockPage.getByTestId('document-preview-xlsx')
      await expect(preview).toBeVisible({ timeout: 5000 })
      await expect(preview.getByRole('cell', { name: 'Item' })).toBeVisible()
      await expect(preview.getByRole('cell', { name: 'Amount' })).toBeVisible()
      await expect(
        preview.getByRole('cell', { name: 'Fence posts' })
      ).toBeVisible()
      await expect(preview.getByRole('cell', { name: '42' })).toBeVisible()
    })
  })
})

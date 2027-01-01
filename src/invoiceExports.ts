import type { Invoice, PaymentTermsDays } from './invoiceTypes'
import { dateDaysAgo, getDueDateIso } from './invoiceDateUtils'
import { PAYMENT_TERMS_OPTIONS } from './components/dashboard/invoiceFormOptions'

type ExportErrorHandler = (message: string) => void

type InvoiceDocumentFormatters = {
  formatDate: (value: string) => string
  formatCurrency: (value: number) => string
  getDueDate: (date: string, paymentTermsDays: PaymentTermsDays) => string
}

function escapeCsvCell(value: string) {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replaceAll('"', '""')}"`
}

export function downloadInvoicesCsv(
  invoicesToExport: Invoice[],
  onError: ExportErrorHandler,
  onSuccess: (count: number) => void,
) {
  if (!invoicesToExport.length) {
    onError('There are no invoices matching the current filters to export.')
    return
  }

  const headers = [
    'Invoice ID',
    'Customer',
    'Billing email',
    'Plan / order',
    'Issue date',
    'Due date',
    'Payment terms',
    'Amount (GBP)',
    'Status',
  ]
  const rows = invoicesToExport.map((invoice) => {
    const paymentTermsDays = invoice.paymentTermsDays
    const paymentTermsLabel = PAYMENT_TERMS_OPTIONS.find((option) => option.days === paymentTermsDays)?.label ?? 'Net 14 days'
    return [
      invoice.id,
      invoice.customer,
      invoice.email,
      invoice.plan,
      invoice.date,
      getDueDateIso(invoice.date, paymentTermsDays),
      paymentTermsLabel,
      invoice.amount.toFixed(2),
      invoice.status,
    ]
  })
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n')

  try {
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `invoices-${dateDaysAgo(0)}.csv`
    link.style.display = 'none'
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
    onSuccess(invoicesToExport.length)
  } catch (error) {
    onError(error instanceof Error
      ? `Could not export invoices. ${error.message}`
      : 'Could not export invoices.')
  }
}

export function downloadInvoicePdf(
  invoice: Invoice,
  formatters: InvoiceDocumentFormatters,
  onError: ExportErrorHandler,
) {
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    onError('Allow pop-ups to print and save this invoice as a PDF.')
    return
  }

  const escapeHtml = (value: string) => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

  printWindow.document.write(`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Invoice ${escapeHtml(invoice.id)}</title>
        <style>
          * { box-sizing: border-box; }
          body { margin: 0; padding: 18mm; color: #242838; font: 14px Arial, sans-serif; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 24px; border-bottom: 1px solid #dfe2e9; }
          .brand { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 700; }
          .brand-mark { width: 28px; height: 28px; border-radius: 6px; background: #6756d8; }
          .invoice-title { text-align: right; }
          h1 { margin: 0 0 4px; font-size: 30px; letter-spacing: 1px; }
          .muted { color: #73798a; font-size: 12px; }
          .summary { display: grid; grid-template-columns: 1fr 220px; gap: 32px; padding: 28px 0; }
          .label { color: #73798a; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
          .customer { margin-top: 8px; font-size: 16px; font-weight: 700; }
          .email { margin-top: 5px; color: #73798a; font-size: 12px; }
          .metadata div { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
          .metadata strong { text-align: right; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; }
          th { padding: 12px; color: #73798a; background: #f6f7fa; font-size: 10px; letter-spacing: .08em; text-align: left; text-transform: uppercase; }
          th:last-child, td:last-child { text-align: right; }
          td { padding: 18px 12px; border-bottom: 1px solid #dfe2e9; font-size: 13px; }
          .totals { width: 250px; margin: 20px 0 0 auto; }
          .total-row { display: flex; justify-content: space-between; padding: 8px 0; }
          .grand-total { margin-top: 8px; padding-top: 14px; border-top: 1px solid #cfd4df; font-size: 16px; font-weight: 700; }
          .footer { display: flex; justify-content: space-between; margin-top: 100px; color: #73798a; font-size: 11px; }
          @page { size: A4; margin: 0; }
          @media print { body { min-height: 297mm; } }
        </style>
      </head>
      <body>
        <header class="header">
          <div class="brand"><span class="brand-mark"></span><span>PulseFlow</span></div>
          <div class="invoice-title"><h1>INVOICE</h1><span class="muted">#${escapeHtml(invoice.id)}</span></div>
        </header>
        <main>
          <section class="summary">
            <div>
              <div class="label">Bill to</div>
              <div class="customer">${escapeHtml(invoice.customer)}</div>
              <div class="email">${escapeHtml(invoice.email)}</div>
            </div>
            <div class="metadata">
              <div><span class="label">Status</span><strong>${escapeHtml(invoice.status)}</strong></div>
              <div><span class="label">Issue date</span><strong>${escapeHtml(formatters.formatDate(invoice.date))}</strong></div>
              <div><span class="label">Due date</span><strong>${escapeHtml(formatters.getDueDate(invoice.date, invoice.paymentTermsDays))}</strong></div>
            </div>
          </section>
          <table>
            <thead><tr><th>Description</th><th>Amount</th></tr></thead>
            <tbody><tr><td>${escapeHtml(invoice.plan)}</td><td>${escapeHtml(formatters.formatCurrency(invoice.amount))}</td></tr></tbody>
          </table>
          <section class="totals">
            <div class="total-row"><span>Subtotal</span><strong>${escapeHtml(formatters.formatCurrency(invoice.amount))}</strong></div>
            <div class="total-row grand-total"><span>Total</span><span>${escapeHtml(formatters.formatCurrency(invoice.amount))}</span></div>
          </section>
        </main>
        <footer class="footer"><span>Thank you for your business.</span><span>PulseFlow</span></footer>
      </body>
    </html>`)
  printWindow.document.close()
  printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true })
  printWindow.focus()
  printWindow.print()
}

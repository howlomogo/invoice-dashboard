import type { Invoice, PaymentTermsDays } from './invoiceTypes'

type InvoiceReminderFormatters = {
  formatCurrency: (value: number) => string
  getDueDate: (date: string, paymentTermsDays: PaymentTermsDays) => string
}

export function buildInvoiceReminderMailto(
  invoice: Invoice,
  { formatCurrency, getDueDate }: InvoiceReminderFormatters,
) {
  const atIndex = invoice.email.lastIndexOf('@')
  const recipient = atIndex > 0 && atIndex < invoice.email.length - 1
    ? `${invoice.email.slice(0, atIndex)}@${invoice.email.slice(atIndex + 1)}.invalid`
    : 'invoice-reminder@example.invalid'
  const dueDate = getDueDate(invoice.date, invoice.paymentTermsDays)
  const subject = `[TEST ONLY] Reminder: invoice ${invoice.id} due ${dueDate}`
  const body = [
    `Hi ${invoice.customer},`,
    '',
    `This is a friendly reminder that invoice ${invoice.id} for ${formatCurrency(invoice.amount)} is due on ${dueDate}.`,
    '',
    'This is a test draft. Its recipient uses the reserved .invalid domain and cannot receive email.',
    '',
    'Please let us know if you have any questions.',
    '',
    'Best,',
    'PulseFlow',
  ].join('\n')

  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

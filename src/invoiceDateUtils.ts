import type { Invoice, PaymentTermsDays } from './invoiceTypes'

const DUE_SOON_DAYS = 7

export function dateDaysAgo(days: number) {
  return dateDaysFromToday(-days)
}

export function dateDaysFromToday(offsetDays: number) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + offsetDays)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function parseInvoiceDate(value: string) {
  return new Date(`${value}T12:00:00`)
}

export function getDueDateIso(value: string, paymentTermsDays: PaymentTermsDays) {
  const date = parseInvoiceDate(value)
  date.setDate(date.getDate() + paymentTermsDays)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function isOverdueInvoice(invoice: Invoice) {
  return invoice.status === 'Pending invoice' &&
    getDueDateIso(invoice.date, invoice.paymentTermsDays) < dateDaysAgo(0)
}

export function isDueSoonInvoice(invoice: Invoice) {
  if (invoice.status !== 'Pending invoice') return false
  const dueDate = getDueDateIso(invoice.date, invoice.paymentTermsDays)
  return dueDate >= dateDaysFromToday(0) && dueDate <= dateDaysFromToday(DUE_SOON_DAYS)
}

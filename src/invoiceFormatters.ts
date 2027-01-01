import type { PaymentTermsDays } from './invoiceTypes'
import { parseInvoiceDate } from './invoiceDateUtils'

export function formatInvoiceDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(parseInvoiceDate(value))
}

export function formatCommentTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function getDueDate(value: string, paymentTermsDays: PaymentTermsDays) {
  const date = parseInvoiceDate(value)
  date.setDate(date.getDate() + paymentTermsDays)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

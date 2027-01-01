import type { PaymentTermsDays } from '@/invoices/invoiceTypes'

export const INVOICE_PLAN_OPTIONS = [
  'Annual platform plan',
  'Design services',
  'Enterprise annual',
  'Implementation services',
  'Pro monthly subscription',
  'Team monthly',
  'Wholesale custom order',
  'Wholesale order',
  'Wholesale stock order',
]

export const PAYMENT_TERMS_OPTIONS: { days: PaymentTermsDays; label: string }[] = [
  { days: 0, label: 'Due on receipt' },
  { days: 7, label: 'Net 7 days' },
  { days: 14, label: 'Net 14 days' },
  { days: 30, label: 'Net 30 days' },
]

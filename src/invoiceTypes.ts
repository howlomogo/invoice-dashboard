export type InvoiceStatus = 'Paid' | 'Pending invoice' | 'Refunded'

export type Invoice = {
  customer: string
  email: string
  initials: string
  plan: string
  date: string
  id: string
  amount: number
  status: InvoiceStatus
  color: string
  paidBy?: string
  paidAt?: string
  refundedBy?: string
  refundedAt?: string
}

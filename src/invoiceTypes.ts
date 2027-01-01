export type InvoiceStatus = 'Paid' | 'Pending invoice' | 'Refunded'
export type PaymentTermsDays = 0 | 7 | 14 | 30
export type InvoiceComment = {
  id: string
  text: string
  author: string
  createdAt: string
}

export type Invoice = {
  customer: string
  email: string
  initials: string
  plan: string
  date: string
  id: string
  amount: number
  paymentTermsDays: PaymentTermsDays
  status: InvoiceStatus
  color: string
  paidBy?: string
  paidAt?: string
  refundedBy?: string
  refundedAt?: string
}

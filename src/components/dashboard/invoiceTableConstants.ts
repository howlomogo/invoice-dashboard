export type InvoicePageSize = 10 | 25 | 50

export const INVOICE_PAGE_SIZE_OPTIONS: InvoicePageSize[] = [10, 25, 50]

export type InvoiceSortKey = 'customer' | 'plan' | 'date' | 'dueDate' | 'id' | 'amount' | 'status'
export type InvoiceSort = { key: InvoiceSortKey; direction: 'asc' | 'desc' }

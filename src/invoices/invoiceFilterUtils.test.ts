import { describe, expect, it } from 'vitest'
import { filterInvoices, sortInvoices } from './invoiceFilterUtils'
import type { Invoice } from './invoiceTypes'
import type { Filters } from '../hooks/useInvoiceFilterState'

const invoices: Invoice[] = [
  {
    customer: 'Acme Studio',
    email: 'billing@acme.test',
    initials: 'AS',
    plan: 'Design services',
    date: '2026-12-01',
    id: 'INV-2026-001',
    amount: 200,
    paymentTermsDays: 14,
    status: 'Paid',
    color: 'violet',
  },
  {
    customer: 'Acme Studio',
    email: 'billing@acme.test',
    initials: 'AS',
    plan: 'Design services',
    date: '2026-12-02',
    id: 'INV-2026-002',
    amount: 100,
    paymentTermsDays: 14,
    status: 'Pending invoice',
    color: 'violet',
  },
  {
    customer: 'Other Company',
    email: 'team@other.test',
    initials: 'OC',
    plan: 'Annual platform plan',
    date: '2026-12-03',
    id: 'INV-2026-003',
    amount: 100,
    paymentTermsDays: 14,
    status: 'Paid',
    color: 'blue',
  },
]

describe('invoice filter utilities', () => {
  it('combines case-insensitive search with selected invoice statuses', () => {
    const filters: Filters = {
      search: ' ACME ',
      statuses: ['paid'],
      dateRange: 'all',
    }

    expect(filterInvoices(invoices, filters).map(({ id }) => id)).toEqual(['INV-2026-001'])
  })

  it('sorts without mutating input and applies the existing date/id tie-breaker', () => {
    const sorted = sortInvoices(invoices, { key: 'amount', direction: 'asc' })

    expect(sorted.map(({ id }) => id)).toEqual(['INV-2026-003', 'INV-2026-002', 'INV-2026-001'])
    expect(invoices.map(({ id }) => id)).toEqual(['INV-2026-001', 'INV-2026-002', 'INV-2026-003'])
  })
})

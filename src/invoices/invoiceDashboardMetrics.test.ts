import { afterEach, describe, expect, it, vi } from 'vitest'
import { getInvoiceDashboardMetrics } from './invoiceDashboardMetrics'
import type { Invoice } from './invoiceTypes'

function createInvoice(
  id: string,
  status: Invoice['status'],
  amount: number,
  plan: string,
  date = '2026-12-31',
): Invoice {
  return {
    customer: 'Acme Studio',
    email: 'billing@acme.test',
    initials: 'AS',
    plan,
    date,
    id,
    amount,
    paymentTermsDays: 14,
    status,
    color: 'violet',
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('invoice dashboard metrics', () => {
  it('calculates status totals and charts paid revenue by day', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-31T12:00:00'))
    const records = [
      createInvoice('INV-2026-001', 'Paid', 200, 'Monthly subscription'),
      createInvoice('INV-2026-002', 'Paid', 100, 'Design services'),
      createInvoice('INV-2026-003', 'Paid', 50, 'Design services', '2026-12-30'),
      createInvoice('INV-2026-004', 'Pending invoice', 300, 'Annual subscription'),
      createInvoice('INV-2026-005', 'Refunded', 75, 'Design services'),
    ]

    const metrics = getInvoiceDashboardMetrics(records, '7d')

    expect(metrics).toMatchObject({
      paidRevenue: 350,
      activeSubscriptions: 1,
      unpaidCount: 1,
      refundRate: 20,
    })
    expect(metrics.chartData).toHaveLength(7)
    expect(metrics.chartData.slice(-2).map(({ amount }) => amount)).toEqual([50, 300])
  })

  it('returns zero totals and a zero-filled chart when there are no invoices', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-31T12:00:00'))

    expect(getInvoiceDashboardMetrics([], '7d')).toMatchObject({
      paidRevenue: 0,
      activeSubscriptions: 0,
      unpaidCount: 0,
      refundRate: 0,
      chartData: Array.from({ length: 7 }, () => expect.objectContaining({ amount: 0 })),
    })
  })
})

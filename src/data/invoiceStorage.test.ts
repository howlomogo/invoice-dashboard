import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Invoice } from '../invoices/invoiceTypes'
import { loadInvoices } from './invoiceStorage'

const invoice: Invoice = {
  customer: 'Acme Studio',
  email: 'billing@acme.test',
  initials: 'AS',
  plan: 'Design services',
  date: '2026-12-01',
  id: 'INV-2026-001',
  amount: 200,
  paymentTermsDays: 14,
  status: 'Pending invoice',
  color: 'violet',
}

function storeDemoSnapshot() {
  window.localStorage.setItem(
    'pulseflow.demo-invoices.v1',
    JSON.stringify({ version: 1, invoices: [invoice] }),
  )
}

afterEach(() => {
  window.localStorage.clear()
})

describe('invoice storage restoration', () => {
  it('reports corrupt created invoices and statuses while restoring valid demo invoices', async () => {
    storeDemoSnapshot()
    window.localStorage.setItem('pulseflow.created-invoices.v1', JSON.stringify([{ ...invoice, amount: -1 }]))
    window.localStorage.setItem(
      'pulseflow.invoice-statuses.v1',
      JSON.stringify({ [invoice.id]: { status: 'Unknown' } }),
    )
    const onError = vi.fn()

    await expect(loadInvoices('Alex Morgan', onError)).resolves.toEqual([invoice])

    expect(onError).toHaveBeenCalledTimes(2)
    expect(onError).toHaveBeenNthCalledWith(
      1,
      'Could not restore created invoices. Stored created invoice data is invalid.',
    )
    expect(onError).toHaveBeenNthCalledWith(
      2,
      'Could not restore saved invoice statuses. Stored invoice status data is invalid.',
    )
  })

  it('restores persisted paid status and its metadata', async () => {
    storeDemoSnapshot()
    window.localStorage.setItem(
      'pulseflow.invoice-statuses.v1',
      JSON.stringify({
        [invoice.id]: {
          status: 'Paid',
          paidBy: 'Alex Morgan',
          paidAt: '2026-12-02T10:00:00.000Z',
        },
      }),
    )
    const onError = vi.fn()

    await expect(loadInvoices('Other User', onError)).resolves.toEqual([{
      ...invoice,
      status: 'Paid',
      paidBy: 'Alex Morgan',
      paidAt: '2026-12-02T10:00:00.000Z',
      refundedBy: undefined,
      refundedAt: undefined,
    }])

    expect(onError).not.toHaveBeenCalled()
  })
})

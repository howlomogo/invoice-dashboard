import { act, cleanup, renderHook } from '@testing-library/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { persistInvoiceStatuses } from '@/data/invoiceStorage'
import type { Invoice } from '@/invoices/invoiceTypes'
import { useInvoiceStatus } from './useInvoiceStatus'

vi.mock('@/data/invoiceStorage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/invoiceStorage')>()
  return { ...actual, persistInvoiceStatuses: vi.fn(actual.persistInvoiceStatuses) }
})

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

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  window.localStorage.clear()
})

describe('useInvoiceStatus', () => {
  it('confirms, persists, and clears a paid status transition', async () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => {
      const [invoices, setInvoices] = useState([invoice])
      return {
        invoices,
        ...useInvoiceStatus(invoices, setInvoices, invoices[0], 'Alex Morgan'),
      }
    })

    act(() => result.current.requestStatusConfirmation('Paid'))
    expect(result.current.pendingStatusConfirmation).toBe('Paid')

    act(() => result.current.confirmStatusChange('Paid'))
    expect(result.current.pendingStatusConfirmation).toBeNull()
    expect(result.current.invoices[0].status).toBe('Paid')
    expect(result.current.invoices[0].paidBy).toBe('Alex Morgan')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(450)
    })

    expect(result.current.savingInvoiceId).toBeNull()
    const persistedStatuses = window.localStorage.getItem('pulseflow.invoice-statuses.v1')
    expect(persistedStatuses).not.toBeNull()
    expect(JSON.parse(persistedStatuses ?? '{}')).toMatchObject({
      'INV-2026-001': {
        status: 'Paid',
        paidBy: 'Alex Morgan',
      },
    })
  })

  it('reverts the optimistic status update and reports the persistence error', async () => {
    vi.useFakeTimers()
    const persistenceError = new Error('Storage unavailable')
    vi.mocked(persistInvoiceStatuses).mockImplementationOnce(() => {
      throw persistenceError
    })
    const toastError = vi.spyOn(toast, 'error')
    const { result } = renderHook(() => {
      const [invoices, setInvoices] = useState([invoice])
      return {
        invoices,
        ...useInvoiceStatus(invoices, setInvoices, invoices[0], 'Alex Morgan'),
      }
    })

    act(() => result.current.confirmStatusChange('Paid'))
    expect(result.current.invoices[0].status).toBe('Paid')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(450)
    })

    expect(result.current.invoices).toEqual([invoice])
    expect(result.current.savingInvoiceId).toBeNull()
    expect(result.current.savingInvoiceStatus).toBeNull()
    expect(toastError).toHaveBeenCalledWith('Storage unavailable The change was reverted.')
  })

  it('records refund metadata and clears previous paid metadata', async () => {
    vi.useFakeTimers()
    const paidInvoice: Invoice = {
      ...invoice,
      status: 'Paid',
      paidBy: 'Previous User',
      paidAt: '2026-12-02T10:00:00.000Z',
    }
    const { result } = renderHook(() => {
      const [invoices, setInvoices] = useState([paidInvoice])
      return {
        invoices,
        ...useInvoiceStatus(invoices, setInvoices, invoices[0], 'Alex Morgan'),
      }
    })

    act(() => result.current.confirmStatusChange('Refunded'))

    expect(result.current.invoices[0]).toMatchObject({
      status: 'Refunded',
      refundedBy: 'Alex Morgan',
      paidBy: undefined,
      paidAt: undefined,
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(450)
    })

    const persistedStatuses = JSON.parse(window.localStorage.getItem('pulseflow.invoice-statuses.v1') ?? '{}')
    expect(persistedStatuses).toMatchObject({
      'INV-2026-001': {
        status: 'Refunded',
        refundedBy: 'Alex Morgan',
      },
    })
    expect(persistedStatuses['INV-2026-001']).not.toHaveProperty('paidBy')
  })
})

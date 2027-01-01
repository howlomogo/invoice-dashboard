import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadInvoices } from '@/data/invoiceStorage'
import type { Invoice } from '@/invoices/invoiceTypes'
import { useInvoiceData } from './useInvoiceData'

vi.mock('@/data/invoiceStorage', () => ({ loadInvoices: vi.fn() }))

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
  vi.clearAllMocks()
})

describe('useInvoiceData', () => {
  it('loads invoices and notifies the caller when loading completes', async () => {
    vi.mocked(loadInvoices).mockResolvedValue([invoice])
    const onLoaded = vi.fn()
    const onStorageError = vi.fn()
    const { result } = renderHook(() => useInvoiceData('Alex Morgan', onLoaded, onStorageError))

    expect(result.current.isLoading).toBe(true)
    expect(result.current.loadError).toBeNull()

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.invoices).toEqual([invoice])
    expect(result.current.loadError).toBeNull()
    expect(onLoaded).toHaveBeenCalledWith([invoice])
    expect(loadInvoices).toHaveBeenCalledWith('Alex Morgan', onStorageError)
  })

  it('exposes loading failures without notifying the success callback', async () => {
    vi.mocked(loadInvoices).mockRejectedValue(new Error('Could not read invoice data.'))
    const onLoaded = vi.fn()
    const { result } = renderHook(() => useInvoiceData('Alex Morgan', onLoaded, vi.fn()))

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.invoices).toEqual([])
    expect(result.current.loadError).toBe('Could not read invoice data.')
    expect(onLoaded).not.toHaveBeenCalled()
  })

  it('ignores a load result that arrives after unmount', async () => {
    let resolveLoad!: (records: Invoice[]) => void
    vi.mocked(loadInvoices).mockReturnValue(new Promise((resolve) => {
      resolveLoad = resolve
    }))
    const onLoaded = vi.fn()
    const { unmount } = renderHook(() => useInvoiceData('Alex Morgan', onLoaded, vi.fn()))

    unmount()
    await act(async () => resolveLoad([invoice]))

    expect(onLoaded).not.toHaveBeenCalled()
  })
})

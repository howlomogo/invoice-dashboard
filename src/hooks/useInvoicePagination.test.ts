import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useInvoicePagination } from './useInvoicePagination'
import type { Invoice } from '@/invoices/invoiceTypes'

afterEach(cleanup)

describe('useInvoicePagination', () => {
  it('changes page size, navigates, and resets the displayed page', () => {
    const invoices = Array.from({ length: 30 }, (_, index): Invoice => ({
      customer: `Customer ${index}`,
      email: `customer${index}@example.test`,
      initials: 'CU',
      plan: 'Design services',
      date: '2026-12-01',
      id: `INV-2026-${String(index + 1).padStart(3, '0')}`,
      amount: 100 + index,
      paymentTermsDays: 14,
      status: 'Pending invoice',
      color: 'violet',
    }))
    const { result } = renderHook(() => useInvoicePagination())

    act(() => result.current.changePageSize('25'))
    let page = result.current.getPagination(invoices, invoices.length)
    expect(page.displayedPage).toBe(1)
    expect(page.totalPages).toBe(2)
    expect(page.firstInvoiceNumber).toBe(1)
    expect(page.lastInvoiceNumber).toBe(25)

    let selectedInvoice: Invoice | null = null
    act(() => {
      selectedInvoice = page.goToPage(2)
    })
    expect(selectedInvoice).toBe(invoices[25])

    page = result.current.getPagination(invoices, invoices.length)
    expect(page.displayedPage).toBe(2)
    expect(page.firstInvoiceNumber).toBe(26)
    expect(page.lastInvoiceNumber).toBe(30)

    act(() => result.current.resetPage())
    expect(result.current.getPagination(invoices, invoices.length).displayedPage).toBe(1)
  })
})

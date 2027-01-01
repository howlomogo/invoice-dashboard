import { act, cleanup, renderHook } from '@testing-library/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Invoice } from '@/invoices/invoiceTypes'
import { useInvoiceCreation } from './useInvoiceCreation'

const existingInvoice: Invoice = {
  customer: 'Existing Customer',
  email: 'existing@example.test',
  initials: 'EC',
  plan: 'Design services',
  date: '2026-12-20',
  id: 'INV-2027-004',
  amount: 100,
  paymentTermsDays: 14,
  status: 'Pending invoice',
  color: 'blue',
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  window.localStorage.clear()
})

describe('useInvoiceCreation', () => {
  it('creates a normalized pending invoice, persists it, and selects it', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-01T12:00:00'))
    const onCreated = vi.fn()
    const onStorageError = vi.fn()
    const { result } = renderHook(() => {
      const [invoices, setInvoices] = useState([existingInvoice])
      return {
        invoices,
        ...useInvoiceCreation(invoices, setInvoices, onCreated, onStorageError),
      }
    })

    act(() => {
      result.current.openDialog()
      result.current.onChange.customer('  Avery Morgan  ')
      result.current.onChange.email('  avery@example.test  ')
      result.current.onChange.plan('  Monthly subscription  ')
      result.current.onChange.amount('125.50')
      result.current.onChange.paymentTermsDays(30)
    })

    const event = { preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>
    act(() => result.current.submit(event))

    const createdInvoice = result.current.invoices.find(({ id }) => id === 'INV-2027-005')
    expect(createdInvoice).toMatchObject({
      customer: 'Avery Morgan',
      email: 'avery@example.test',
      initials: 'AM',
      plan: 'Monthly subscription',
      date: '2027-01-01',
      amount: 125.5,
      paymentTermsDays: 30,
      status: 'Pending invoice',
    })
    expect(result.current.invoices[0]?.id).toBe('INV-2027-005')
    expect(result.current.dialogOpen).toBe(false)
    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(onCreated).toHaveBeenCalledWith('INV-2027-005')
    expect(onStorageError).not.toHaveBeenCalled()
    expect(JSON.parse(window.localStorage.getItem('pulseflow.created-invoices.v1') ?? '[]'))
      .toContainEqual(createdInvoice)
    expect(JSON.parse(window.localStorage.getItem('pulseflow.invoice-statuses.v1') ?? '{}'))
      .toMatchObject({ 'INV-2027-005': { status: 'Pending invoice' } })
  })

  it('does not create an invoice when the amount is not positive', () => {
    const toastError = vi.spyOn(toast, 'error')
    const onCreated = vi.fn()
    const { result } = renderHook(() => {
      const [invoices, setInvoices] = useState([existingInvoice])
      return {
        invoices,
        ...useInvoiceCreation(invoices, setInvoices, onCreated, vi.fn()),
      }
    })

    act(() => {
      result.current.onChange.customer('Avery Morgan')
      result.current.onChange.email('avery@example.test')
      result.current.onChange.plan('Monthly subscription')
      result.current.onChange.amount('0')
    })

    const event = { preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>
    act(() => result.current.submit(event))

    expect(result.current.invoices).toEqual([existingInvoice])
    expect(onCreated).not.toHaveBeenCalled()
    expect(window.localStorage.getItem('pulseflow.created-invoices.v1')).toBeNull()
    expect(toastError).toHaveBeenCalledWith('Complete all fields with a valid amount.')
  })
})

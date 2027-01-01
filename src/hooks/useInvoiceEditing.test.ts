import { act, cleanup, renderHook } from '@testing-library/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Invoice } from '@/invoices/invoiceTypes'
import { useInvoiceEditing } from './useInvoiceEditing'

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
  window.localStorage.clear()
})

describe('useInvoiceEditing', () => {
  it('saves normalized invoice details and persists the edit', () => {
    const { result } = renderHook(() => {
      const [invoices, setInvoices] = useState([invoice])
      return {
        invoices,
        ...useInvoiceEditing(invoices, setInvoices, vi.fn()),
      }
    })

    act(() => result.current.startEditing(invoice))
    act(() => {
      result.current.onChange.customer('  Avery Morgan  ')
      result.current.onChange.email('  avery@example.test  ')
      result.current.onChange.plan('Monthly subscription')
      result.current.onChange.amount('220.75')
      result.current.onChange.date('2027-01-02')
      result.current.onChange.paymentTermsDays(7)
    })

    const event = { preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>
    act(() => result.current.save(event))

    expect(result.current.invoices[0]).toMatchObject({
      customer: 'Avery Morgan',
      email: 'avery@example.test',
      initials: 'AM',
      plan: 'Monthly subscription',
      date: '2027-01-02',
      amount: 220.75,
      paymentTermsDays: 7,
      status: 'Pending invoice',
    })
    expect(result.current.draft).toBeNull()
    expect(JSON.parse(window.localStorage.getItem('pulseflow.invoice-edits.v1') ?? '{}'))
      .toMatchObject({
        'INV-2026-001': {
          customer: 'Avery Morgan',
          email: 'avery@example.test',
          amount: 220.75,
          paymentTermsDays: 7,
        },
      })
    expect(event.preventDefault).toHaveBeenCalledOnce()
  })

  it('keeps the edit open and does not persist an invalid amount', () => {
    const toastError = vi.spyOn(toast, 'error')
    const { result } = renderHook(() => {
      const [invoices, setInvoices] = useState([invoice])
      return {
        invoices,
        ...useInvoiceEditing(invoices, setInvoices, vi.fn()),
      }
    })

    act(() => result.current.startEditing(invoice))
    act(() => result.current.onChange.amount('0'))

    const event = { preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>
    act(() => result.current.save(event))

    expect(result.current.invoices).toEqual([invoice])
    expect(result.current.draft).not.toBeNull()
    expect(window.localStorage.getItem('pulseflow.invoice-edits.v1')).toBeNull()
    expect(toastError).toHaveBeenCalledWith('Complete all fields with a valid amount.')
  })
})

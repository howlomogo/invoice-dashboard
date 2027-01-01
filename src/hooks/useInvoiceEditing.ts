import { useState } from 'react'
import type { FormEvent, SetStateAction, Dispatch } from 'react'
import { toast } from 'sonner'
import type { Invoice, PaymentTermsDays } from '../invoices/invoiceTypes'
import { getInvoiceInitials } from '../invoices/invoiceUtils'
import {
  isValidInvoiceDate,
  loadInvoiceEdits,
  persistInvoiceEdits,
} from '../data/invoiceStorage'
import type { EditableInvoiceDetails, StorageErrorHandler } from '../data/invoiceStorage'

type InvoiceEditDraft = Omit<EditableInvoiceDetails, 'amount' | 'paymentTermsDays'> & {
  amount: string
  id: string
  paymentTermsDays: PaymentTermsDays
}

export function useInvoiceEditing(
  invoices: Invoice[],
  setInvoices: Dispatch<SetStateAction<Invoice[]>>,
  onStorageError: StorageErrorHandler,
) {
  const [draft, setDraft] = useState<InvoiceEditDraft | null>(null)

  const startEditing = (invoice: Invoice) => {
    if (invoice.status !== 'Pending invoice') return
    setDraft({
      id: invoice.id,
      customer: invoice.customer,
      email: invoice.email,
      initials: invoice.initials,
      plan: invoice.plan,
      date: invoice.date,
      amount: String(invoice.amount),
      paymentTermsDays: invoice.paymentTermsDays,
    })
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft) return

    const originalInvoice = invoices.find((invoice) => invoice.id === draft.id)
    if (!originalInvoice || originalInvoice.status !== 'Pending invoice') {
      toast.error('Only pending invoices can be edited.')
      setDraft(null)
      return
    }

    const amount = Number(draft.amount)
    if (!draft.customer.trim() ||
      !draft.email.trim() ||
      !draft.plan.trim() ||
      !isValidInvoiceDate(draft.date) ||
      !Number.isFinite(amount) ||
      amount <= 0) {
      toast.error('Complete all fields with a valid amount.')
      return
    }

    const details: EditableInvoiceDetails = {
      customer: draft.customer.trim(),
      email: draft.email.trim(),
      initials: getInvoiceInitials(draft.customer),
      plan: draft.plan,
      date: draft.date,
      amount,
      paymentTermsDays: draft.paymentTermsDays,
    }
    const nextInvoices = invoices
      .map((invoice): Invoice => invoice.id === draft.id ? { ...invoice, ...details } : invoice)
      .sort((left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id))
    const nextEdits = { ...loadInvoiceEdits(onStorageError), [draft.id]: details }

    try {
      persistInvoiceEdits(nextEdits)
      setInvoices(nextInvoices)
      setDraft(null)
      toast.success(`Invoice ${draft.id} updated.`)
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not save invoice changes. ${error.message}`
        : 'Could not save invoice changes.')
    }
  }

  const updateDraft = <Key extends keyof InvoiceEditDraft>(
    key: Key,
    value: InvoiceEditDraft[Key],
  ) => {
    setDraft((current) => current ? { ...current, [key]: value } : null)
  }

  return {
    draft,
    startEditing,
    save,
    close: () => setDraft(null),
    onChange: {
      customer: (value: string) => updateDraft('customer', value),
      email: (value: string) => updateDraft('email', value),
      plan: (value: string) => updateDraft('plan', value),
      amount: (value: string) => updateDraft('amount', value),
      date: (value: string) => updateDraft('date', value),
      paymentTermsDays: (value: PaymentTermsDays) => updateDraft('paymentTermsDays', value),
    },
  }
}

import { useState } from 'react'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { toast } from 'sonner'
import { dateDaysAgo } from '../invoices/invoiceDateUtils'
import { getInvoiceInitials } from '../invoices/invoiceUtils'
import type { Invoice, PaymentTermsDays } from '../invoices/invoiceTypes'
import {
  loadCreatedInvoices,
  persistCreatedInvoices,
  persistInvoiceStatuses,
} from '../data/invoiceStorage'
import type { StorageErrorHandler } from '../data/invoiceStorage'

export function useInvoiceCreation(
  invoices: Invoice[],
  setInvoices: Dispatch<SetStateAction<Invoice[]>>,
  onCreated: (invoiceId: string) => void,
  onStorageError: StorageErrorHandler,
) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [duplicateSourceInvoiceId, setDuplicateSourceInvoiceId] = useState<string | null>(null)
  const [customer, setCustomer] = useState('')
  const [email, setEmail] = useState('')
  const [plan, setPlan] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentTermsDays, setPaymentTermsDays] = useState<PaymentTermsDays>(14)
  const [date, setDate] = useState(() => dateDaysAgo(0))

  const resetForm = () => {
    setCustomer('')
    setEmail('')
    setPlan('')
    setAmount('')
    setPaymentTermsDays(14)
    setDate(dateDaysAgo(0))
  }

  const openDialog = () => setDialogOpen(true)

  const openDuplicateDraft = (invoice: Invoice) => {
    resetForm()
    setCustomer(invoice.customer)
    setEmail(invoice.email)
    setPlan(invoice.plan)
    setAmount(String(invoice.amount))
    setPaymentTermsDays(invoice.paymentTermsDays)
    setDuplicateSourceInvoiceId(invoice.id)
    setDialogOpen(true)
  }

  const handleDialogOpenChange = (open: boolean) => {
    setDialogOpen(open)
    if (!open && duplicateSourceInvoiceId) {
      setDuplicateSourceInvoiceId(null)
      resetForm()
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedAmount = Number(amount)
    if (!customer.trim() || !email.trim() || !plan.trim() || !date ||
      !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Complete all fields with a valid amount.')
      return
    }

    const highestSequence = invoices.reduce((highest, invoice) => {
      const match = invoice.id.match(/^INV-\d{4}-(\d+)$/)
      return match ? Math.max(highest, Number(match[1])) : highest
    }, 0)
    const year = Number(date.slice(0, 4))
    const id = `INV-${year}-${String(highestSequence + 1).padStart(3, '0')}`
    const invoice: Invoice = {
      customer: customer.trim(),
      email: email.trim(),
      initials: getInvoiceInitials(customer),
      plan: plan.trim(),
      date,
      id,
      amount: parsedAmount,
      paymentTermsDays,
      status: 'Pending invoice',
      color: 'violet',
    }

    const createdInvoices = [...loadCreatedInvoices(onStorageError), invoice]
    const nextInvoices = [...invoices, invoice].sort((left, right) =>
      right.date.localeCompare(left.date) || right.id.localeCompare(left.id),
    )
    try {
      persistCreatedInvoices(createdInvoices)
      persistInvoiceStatuses(nextInvoices)
      setInvoices(nextInvoices)
      setDialogOpen(false)
      setDuplicateSourceInvoiceId(null)
      resetForm()
      onCreated(invoice.id)
      toast.success(`Invoice ${invoice.id} created.`)
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not create the invoice. ${error.message}`
        : 'Could not create the invoice.')
    }
  }

  return {
    dialogOpen,
    duplicateSourceInvoiceId,
    values: { customer, email, plan, amount, date, paymentTermsDays },
    onChange: {
      customer: setCustomer,
      email: setEmail,
      plan: setPlan,
      amount: setAmount,
      date: setDate,
      paymentTermsDays: setPaymentTermsDays,
    },
    openDialog,
    openDuplicateDraft,
    onDialogOpenChange: handleDialogOpenChange,
    submit,
  }
}

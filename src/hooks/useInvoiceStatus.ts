import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { toast } from 'sonner'
import type { Invoice, InvoiceStatus } from '@/invoices/invoiceTypes'
import { persistInvoiceStatuses } from '@/data/invoiceStorage'

type StatusTransition = Extract<InvoiceStatus, 'Paid' | 'Refunded'>

const MOCK_SAVE_FAILURE_RATE = 0

function saveInvoiceStatus(invoiceId: string) {
  return new Promise<void>((resolve, reject) => {
    window.setTimeout(() => {
      if (Math.random() < MOCK_SAVE_FAILURE_RATE) {
        reject(new Error(`Could not save ${invoiceId}.`))
        return
      }
      resolve()
    }, 450)
  })
}

export function useInvoiceStatus(
  invoices: Invoice[],
  setInvoices: Dispatch<SetStateAction<Invoice[]>>,
  invoice: Invoice | null,
  currentUser: string,
) {
  const [savingInvoiceId, setSavingInvoiceId] = useState<string | null>(null)
  const [savingInvoiceStatus, setSavingInvoiceStatus] = useState<StatusTransition | null>(null)
  const [pendingStatusConfirmation, setPendingStatusConfirmation] = useState<StatusTransition | null>(null)

  const updateInvoiceStatus = async (status: StatusTransition) => {
    const requiredStatus = status === 'Paid' ? 'Pending invoice' : 'Paid'
    if (!invoice || invoice.status !== requiredStatus || savingInvoiceId) return

    const invoiceBeingUpdated = invoice
    const previousInvoices = invoices
    const statusChangedAt = new Date().toISOString()
    const updatedInvoices = invoices.map((record): Invoice =>
      record.id === invoiceBeingUpdated.id
        ? {
          ...record,
          status,
          paidBy: status === 'Paid' ? currentUser : undefined,
          paidAt: status === 'Paid' ? statusChangedAt : undefined,
          refundedBy: status === 'Refunded' ? currentUser : undefined,
          refundedAt: status === 'Refunded' ? statusChangedAt : undefined,
        }
        : record,
    )
    setSavingInvoiceId(invoiceBeingUpdated.id)
    setSavingInvoiceStatus(status)
    setInvoices(updatedInvoices)
    try {
      await saveInvoiceStatus(invoiceBeingUpdated.id)
      persistInvoiceStatuses(updatedInvoices)
      toast.success(`Invoice ${invoiceBeingUpdated.id} marked as ${status.toLowerCase()}.`)
    } catch (error) {
      setInvoices(previousInvoices)
      toast.error(error instanceof Error
        ? `${error.message} The change was reverted.`
        : 'Could not save the invoice. The change was reverted.')
    } finally {
      setSavingInvoiceId(null)
      setSavingInvoiceStatus(null)
    }
  }

  const requestStatusConfirmation = (status: StatusTransition) => setPendingStatusConfirmation(status)
  const dismissStatusConfirmation = () => setPendingStatusConfirmation(null)
  const confirmStatusChange = (status: StatusTransition) => {
    updateInvoiceStatus(status)
    dismissStatusConfirmation()
  }

  return {
    savingInvoiceId,
    savingInvoiceStatus,
    pendingStatusConfirmation,
    requestStatusConfirmation,
    dismissStatusConfirmation,
    confirmStatusChange,
  }
}

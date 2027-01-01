import { useCallback, useState } from 'react'
import type { Invoice } from '@/invoices/invoiceTypes'

export function useInvoiceSelection() {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)

  const selectInitialInvoice = useCallback((invoices: Invoice[]) => {
    setSelectedInvoiceId(invoices[0]?.id ?? null)
  }, [])

  return { selectedInvoiceId, setSelectedInvoiceId, selectInitialInvoice }
}

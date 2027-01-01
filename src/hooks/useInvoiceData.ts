import { useEffect, useState } from 'react'
import type { Invoice } from '../invoices/invoiceTypes'
import { loadInvoices } from '../data/invoiceStorage'
import type { StorageErrorHandler } from '../data/invoiceStorage'

export function useInvoiceData(
  currentUser: string,
  onLoaded: (records: Invoice[]) => void,
  onStorageError: StorageErrorHandler,
) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadInvoices(currentUser, onStorageError)
      .then((records) => {
        if (!active) return
        setInvoices(records)
        onLoaded(records)
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoadError(error instanceof Error ? error.message : 'An unexpected error occurred.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [currentUser, onLoaded, onStorageError])

  return { invoices, setInvoices, isLoading, loadError }
}

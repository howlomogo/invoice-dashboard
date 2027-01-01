import { useCallback, useState } from 'react'
import type { Invoice } from '@/invoices/invoiceTypes'
import {
  INVOICE_PAGE_SIZE_OPTIONS,
  type InvoicePageSize,
} from '@/components/dashboard/invoice-table/invoiceTableConstants'

export function useInvoicePagination() {
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState<InvoicePageSize>(10)

  const resetPage = useCallback(() => setCurrentPage(1), [])

  const changePageSize = (value: string) => {
    const nextPageSize = INVOICE_PAGE_SIZE_OPTIONS.find((size) => size === Number(value))
    if (nextPageSize === undefined) return
    setPageSize(nextPageSize)
    resetPage()
  }

  const getPagination = (sortedInvoices: Invoice[], filteredCount: number) => {
    const totalPages = Math.ceil(filteredCount / pageSize)
    const displayedPage = totalPages ? Math.min(currentPage, totalPages) : 1
    const pageInvoices = sortedInvoices.slice(
      (displayedPage - 1) * pageSize,
      displayedPage * pageSize,
    )
    const firstInvoiceNumber = filteredCount ? (displayedPage - 1) * pageSize + 1 : 0
    const lastInvoiceNumber = Math.min(displayedPage * pageSize, filteredCount)

    const goToPage = (page: number) => {
      const nextPage = Math.min(Math.max(page, 1), Math.max(totalPages, 1))
      setCurrentPage(nextPage)
      return sortedInvoices[(nextPage - 1) * pageSize] ?? null
    }

    return {
      pageInvoices,
      displayedPage,
      totalPages,
      firstInvoiceNumber,
      lastInvoiceNumber,
      goToPage,
    }
  }

  return { pageSize, resetPage, changePageSize, getPagination }
}

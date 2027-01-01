import { useCallback, useMemo, useState } from 'react'
import type { Invoice } from '@/invoices/invoiceTypes'
import { getInvoiceDashboardMetrics } from '@/invoices/invoiceDashboardMetrics'
import { filterInvoices, sortInvoices } from '@/invoices/invoiceFilterUtils'
import { useInvoiceFilterState } from './useInvoiceFilterState'
import type { Filters, StatusKey } from './useInvoiceFilterState'
import { useInvoicePagination } from './useInvoicePagination'

export { dateRanges, statusOptions } from './useInvoiceFilterState'
export type { DateRange, Filters, StatusKey } from './useInvoiceFilterState'
import type {
  InvoicePageSize,
  InvoiceSort,
  InvoiceSortKey,
} from '@/components/dashboard/invoice-table/invoiceTableConstants'

type UseInvoiceFiltersResult = {
  filters: Filters
  searchInput: string
  setSearchInput: (value: string) => void
  updateFilters: (updates: Partial<Filters>, replace?: boolean) => void
  filteredInvoices: Invoice[]
  pageInvoices: Invoice[]
  displayedPage: number
  pageSize: InvoicePageSize
  invoiceSort: InvoiceSort
  totalPages: number
  firstInvoiceNumber: number
  lastInvoiceNumber: number
  paidRevenue: number
  activeSubscriptions: number
  unpaidCount: number
  refundRate: number
  chartData: { day: string; amount: number }[]
  toggleStatus: (key: StatusKey) => void
  toggleInvoiceSort: (key: InvoiceSortKey) => void
  changePageSize: (value: string) => void
  resetFilters: () => void
  goToPage: (page: number) => Invoice | null
}

export function useInvoiceFilters(invoiceData: Invoice[]): UseInvoiceFiltersResult {
  const pagination = useInvoicePagination()
  const { resetPage, pageSize, changePageSize, getPagination } = pagination
  const filterState = useInvoiceFilterState(resetPage)
  const {
    filters,
    searchInput,
    setSearchInput,
    updateFilters: updateFilterState,
  } = filterState
  const [invoiceSort, setInvoiceSort] = useState<InvoiceSort>({ key: 'date', direction: 'desc' })

  const updateFilters = useCallback((updates: Partial<Filters>, replace = false) => {
    updateFilterState(updates, replace)
    resetPage()
  }, [resetPage, updateFilterState])

  const filteredInvoices = useMemo(() => filterInvoices(invoiceData, filters), [filters, invoiceData])
  const sortedInvoices = useMemo(() => sortInvoices(filteredInvoices, invoiceSort), [filteredInvoices, invoiceSort])
  const {
    pageInvoices,
    displayedPage,
    totalPages,
    firstInvoiceNumber,
    lastInvoiceNumber,
    goToPage,
  } = getPagination(sortedInvoices, filteredInvoices.length)
  const {
    paidRevenue,
    activeSubscriptions,
    unpaidCount,
    refundRate,
    chartData,
  } = getInvoiceDashboardMetrics(filteredInvoices, filters.dateRange)

  const toggleStatus = (key: StatusKey) => {
    const statuses = filters.statuses.includes(key)
      ? filters.statuses.filter((status) => status !== key)
      : [...filters.statuses, key]
    updateFilters({ statuses })
  }

  const toggleInvoiceSort = (key: InvoiceSortKey) => {
    setInvoiceSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }))
    resetPage()
  }

  const resetFilters = () => {
    setSearchInput('')
    updateFilters({ search: '', statuses: [], dateRange: '30d' })
  }

  return {
    filters,
    searchInput,
    setSearchInput,
    updateFilters,
    filteredInvoices,
    pageInvoices,
    displayedPage,
    pageSize,
    invoiceSort,
    totalPages,
    firstInvoiceNumber,
    lastInvoiceNumber,
    paidRevenue,
    activeSubscriptions,
    unpaidCount,
    refundRate,
    chartData,
    toggleStatus,
    toggleInvoiceSort,
    changePageSize,
    resetFilters,
    goToPage,
  }
}

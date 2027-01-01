import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Invoice } from '@/invoiceTypes'
import {
  getDueDateIso,
  isDueSoonInvoice,
  isOverdueInvoice,
  parseInvoiceDate,
} from '@/invoiceDateUtils'
import {
  INVOICE_PAGE_SIZE_OPTIONS,
  type InvoicePageSize,
  type InvoiceSort,
  type InvoiceSortKey,
} from '@/components/dashboard/invoiceTableConstants'

export type StatusKey = 'paid' | 'pending' | 'refunded' | 'due-soon' | 'overdue'
export type DateRange = '7d' | '30d' | '90d' | 'all'
export type Filters = {
  search: string
  statuses: StatusKey[]
  dateRange: DateRange
}

export const statusOptions: { key: StatusKey; label: string; status: Invoice['status'] | null; dot: string }[] = [
  { key: 'paid', label: 'Paid', status: 'Paid', dot: 'paid-dot' },
  { key: 'pending', label: 'Pending invoice', status: 'Pending invoice', dot: 'pending-dot' },
  { key: 'refunded', label: 'Refunded', status: 'Refunded', dot: 'refunded-dot' },
  { key: 'due-soon', label: 'Due soon', status: null, dot: 'due-soon-dot' },
  { key: 'overdue', label: 'Overdue', status: null, dot: 'overdue-dot' },
]

export const dateRanges: { value: DateRange; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
]

function getRangeStart(range: DateRange) {
  if (range === 'all') return null
  const days = Number(range.slice(0, -1))
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - days + 1)
  return start
}

function getChartData(records: Invoice[], range: DateRange) {
  if (range === 'all') {
    const earliestInvoice = records.reduce<Date | null>((earliest, invoice) => {
      const date = parseInvoiceDate(invoice.date)
      return !earliest || date < earliest ? date : earliest
    }, null)
    const today = new Date()
    const cursor = earliestInvoice
      ? new Date(earliestInvoice.getFullYear(), earliestInvoice.getMonth(), 1)
      : new Date(today.getFullYear(), today.getMonth(), 1)
    const lastMonth = new Date(today.getFullYear(), today.getMonth(), 1)
    const data: { day: string; amount: number }[] = []

    while (cursor <= lastMonth) {
      const year = cursor.getFullYear()
      const month = cursor.getMonth()
      const amount = records
        .filter((invoice) => {
          const date = parseInvoiceDate(invoice.date)
          return invoice.status === 'Paid' && date.getFullYear() === year && date.getMonth() === month
        })
        .reduce((sum, invoice) => sum + invoice.amount, 0)
      data.push({
        day: new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit' }).format(cursor),
        amount,
      })
      cursor.setMonth(cursor.getMonth() + 1)
    }
    return data
  }

  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30
  const start = getRangeStart(range)!
  return Array.from({ length: days }, (_, index) => {
    const day = new Date(start)
    day.setDate(day.getDate() + index)
    const amount = records
      .filter((invoice) => invoice.status === 'Paid' && parseInvoiceDate(invoice.date).toDateString() === day.toDateString())
      .reduce((sum, invoice) => sum + invoice.amount, 0)
    return {
      day: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(day),
      amount,
    }
  })
}

function readFiltersFromUrl(): Filters {
  const params = new URLSearchParams(window.location.search)
  const statuses = (params.get('status') ?? '')
    .split(',')
    .filter((key): key is StatusKey => statusOptions.some((option) => option.key === key))
  const range = params.get('range')

  return {
    search: params.get('search') ?? '',
    statuses: [...new Set(statuses)],
    dateRange: dateRanges.some((item) => item.value === range) ? range as DateRange : '30d',
  }
}

function writeFiltersToUrl(filters: Filters, replace = false) {
  const params = new URLSearchParams(window.location.search)
  params.delete('search')
  params.delete('status')
  params.delete('range')
  if (filters.search) params.set('search', filters.search)
  if (filters.statuses.length) params.set('status', filters.statuses.join(','))
  if (filters.dateRange !== '30d') params.set('range', filters.dateRange)

  const query = params.toString()
  const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url)
}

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
  const [filters, setFilters] = useState(readFiltersFromUrl)
  const [searchInput, setSearchInput] = useState(filters.search)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState<InvoicePageSize>(10)
  const [invoiceSort, setInvoiceSort] = useState<InvoiceSort>({ key: 'date', direction: 'desc' })

  const updateFilters = useCallback((updates: Partial<Filters>, replace = false) => {
    const next = { ...filters, ...updates }
    setFilters(next)
    setCurrentPage(1)
    writeFiltersToUrl(next, replace)
  }, [filters])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput !== filters.search) updateFilters({ search: searchInput }, true)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [filters.search, searchInput, updateFilters])

  useEffect(() => {
    const handlePopState = () => {
      const next = readFiltersFromUrl()
      setFilters(next)
      setSearchInput(next.search)
      setCurrentPage(1)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const filteredInvoices = useMemo(() => {
    const rangeStart = getRangeStart(filters.dateRange)
    const query = filters.search.trim().toLowerCase()

    return invoiceData.filter((invoice) => {
      const invoiceDate = parseInvoiceDate(invoice.date)
      const matchesDate = !rangeStart || invoiceDate >= rangeStart
      const matchesStatus = !filters.statuses.length || filters.statuses.some((key) =>
        key === 'overdue'
          ? isOverdueInvoice(invoice)
          : key === 'due-soon'
            ? isDueSoonInvoice(invoice)
            : statusOptions.find((option) => option.key === key)?.status === invoice.status,
      )
      const matchesSearch = !query ||
        [invoice.customer, invoice.email, invoice.plan, invoice.id].some((value) => value.toLowerCase().includes(query))
      return matchesDate && matchesStatus && matchesSearch
    })
  }, [filters, invoiceData])

  const sortedInvoices = useMemo(() => {
    const compareInvoices = (left: Invoice, right: Invoice) => {
      let comparison = 0
      switch (invoiceSort.key) {
        case 'customer':
          comparison = left.customer.localeCompare(right.customer, undefined, { sensitivity: 'base' })
          break
        case 'plan':
          comparison = left.plan.localeCompare(right.plan, undefined, { sensitivity: 'base' })
          break
        case 'date':
          comparison = left.date.localeCompare(right.date)
          break
        case 'dueDate':
          comparison = getDueDateIso(left.date, left.paymentTermsDays)
            .localeCompare(getDueDateIso(right.date, right.paymentTermsDays))
          break
        case 'id':
          comparison = left.id.localeCompare(right.id, undefined, { numeric: true })
          break
        case 'amount':
          comparison = left.amount - right.amount
          break
        case 'status': {
          const leftStatus = isOverdueInvoice(left)
            ? 'Overdue'
            : isDueSoonInvoice(left)
              ? 'Due soon'
              : left.status
          const rightStatus = isOverdueInvoice(right)
            ? 'Overdue'
            : isDueSoonInvoice(right)
              ? 'Due soon'
              : right.status
          comparison = leftStatus.localeCompare(rightStatus)
          break
        }
      }

      if (comparison === 0) {
        return right.date.localeCompare(left.date) || right.id.localeCompare(left.id)
      }
      return invoiceSort.direction === 'asc' ? comparison : -comparison
    }

    return [...filteredInvoices].sort(compareInvoices)
  }, [filteredInvoices, invoiceSort])

  const totalPages = Math.ceil(filteredInvoices.length / pageSize)
  const displayedPage = totalPages ? Math.min(currentPage, totalPages) : 1
  const pageInvoices = sortedInvoices.slice(
    (displayedPage - 1) * pageSize,
    displayedPage * pageSize,
  )
  const firstInvoiceNumber = filteredInvoices.length ? (displayedPage - 1) * pageSize + 1 : 0
  const lastInvoiceNumber = Math.min(displayedPage * pageSize, filteredInvoices.length)
  const paidRevenue = filteredInvoices
    .filter((invoice) => invoice.status === 'Paid')
    .reduce((sum, invoice) => sum + invoice.amount, 0)
  const activeSubscriptions = filteredInvoices
    .filter((invoice) => invoice.status === 'Paid' && invoice.plan.toLowerCase().includes('subscription')).length
  const unpaidCount = filteredInvoices.filter((invoice) => invoice.status === 'Pending invoice').length
  const refundRate = filteredInvoices.length
    ? (filteredInvoices.filter((invoice) => invoice.status === 'Refunded').length / filteredInvoices.length) * 100
    : 0
  const chartData = getChartData(filteredInvoices, filters.dateRange)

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
    setCurrentPage(1)
  }

  const changePageSize = (value: string) => {
    const nextPageSize = INVOICE_PAGE_SIZE_OPTIONS.find((size) => size === Number(value))
    if (nextPageSize === undefined) return
    setPageSize(nextPageSize)
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setSearchInput('')
    updateFilters({ search: '', statuses: [], dateRange: '30d' })
  }

  const goToPage = (page: number) => {
    const nextPage = Math.min(Math.max(page, 1), Math.max(totalPages, 1))
    setCurrentPage(nextPage)
    return sortedInvoices[(nextPage - 1) * pageSize] ?? null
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

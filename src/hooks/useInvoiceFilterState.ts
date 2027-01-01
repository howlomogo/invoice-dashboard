import { useCallback, useEffect, useState } from 'react'
import type { DateRange } from '@/invoices/invoiceDashboardMetrics'
import type { Invoice } from '@/invoices/invoiceTypes'

export type { DateRange } from '@/invoices/invoiceDashboardMetrics'

export type StatusKey = 'paid' | 'pending' | 'refunded' | 'due-soon' | 'overdue'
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

export function useInvoiceFilterState(onPopState: () => void) {
  const [filters, setFilters] = useState(readFiltersFromUrl)
  const [searchInput, setSearchInput] = useState(filters.search)

  const updateFilters = useCallback((updates: Partial<Filters>, replace = false) => {
    const next = { ...filters, ...updates }
    setFilters(next)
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
      onPopState()
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [onPopState])

  return { filters, searchInput, setSearchInput, updateFilters }
}

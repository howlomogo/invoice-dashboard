import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useInvoiceFilterState } from './useInvoiceFilterState'

afterEach(() => {
  cleanup()
  window.history.replaceState({}, '', '/')
})

describe('useInvoiceFilterState', () => {
  it('initializes filters from the URL and preserves unrelated URL parts when updating', () => {
    window.history.replaceState({}, '', '/invoices?keep=1&search=acme&status=paid&range=90d#selected')

    const { result } = renderHook(() => useInvoiceFilterState(vi.fn()))

    expect(result.current.filters).toEqual({
      search: 'acme',
      statuses: ['paid'],
      dateRange: '90d',
    })

    act(() => result.current.updateFilters({ statuses: ['refunded'], dateRange: 'all' }))

    expect(result.current.filters.statuses).toEqual(['refunded'])
    expect(window.location.pathname).toBe('/invoices')
    expect(window.location.hash).toBe('#selected')
    expect(window.location.search).toBe('?keep=1&search=acme&status=refunded&range=all')
  })

  it('restores filter and search input state on browser history navigation', () => {
    const onPopState = vi.fn()
    const { result } = renderHook(() => useInvoiceFilterState(onPopState))

    window.history.pushState({}, '', '/?search=other&status=paid,overdue&range=7d')
    act(() => window.dispatchEvent(new PopStateEvent('popstate')))

    expect(result.current.filters).toEqual({
      search: 'other',
      statuses: ['paid', 'overdue'],
      dateRange: '7d',
    })
    expect(result.current.searchInput).toBe('other')
    expect(onPopState).toHaveBeenCalledOnce()
  })
})

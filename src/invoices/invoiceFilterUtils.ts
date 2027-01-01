import type { Invoice } from './invoiceTypes'
import { getDueDateIso, isDueSoonInvoice, isOverdueInvoice, parseInvoiceDate } from './invoiceDateUtils'
import { getRangeStart } from './invoiceDashboardMetrics'
import type { Filters } from '../hooks/useInvoiceFilterState'
import type { InvoiceSort } from '../components/dashboard/invoice-table/invoiceTableConstants'

export function filterInvoices(invoiceData: Invoice[], filters: Filters) {
  const rangeStart = getRangeStart(filters.dateRange)
  const query = filters.search.trim().toLowerCase()

  return invoiceData.filter((invoice) => {
    const invoiceDate = parseInvoiceDate(invoice.date)
    const matchesDate = !rangeStart || invoiceDate >= rangeStart
    const matchesStatus = !filters.statuses.length || filters.statuses.some((key) => {
      switch (key) {
        case 'overdue':
          return isOverdueInvoice(invoice)
        case 'due-soon':
          return isDueSoonInvoice(invoice)
        case 'paid':
          return invoice.status === 'Paid'
        case 'pending':
          return invoice.status === 'Pending invoice'
        case 'refunded':
          return invoice.status === 'Refunded'
      }
    })
    const matchesSearch = !query ||
      [invoice.customer, invoice.email, invoice.plan, invoice.id].some((value) => value.toLowerCase().includes(query))
    return matchesDate && matchesStatus && matchesSearch
  })
}

function getComparableStatus(invoice: Invoice) {
  return isOverdueInvoice(invoice)
    ? 'Overdue'
    : isDueSoonInvoice(invoice)
      ? 'Due soon'
      : invoice.status
}

export function sortInvoices(invoices: Invoice[], invoiceSort: InvoiceSort) {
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
      case 'status':
        comparison = getComparableStatus(left).localeCompare(getComparableStatus(right))
        break
    }

    if (comparison === 0) {
      return right.date.localeCompare(left.date) || right.id.localeCompare(left.id)
    }
    return invoiceSort.direction === 'asc' ? comparison : -comparison
  }

  return [...invoices].sort(compareInvoices)
}

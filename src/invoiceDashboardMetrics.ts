import type { Invoice } from './invoiceTypes'
import { parseInvoiceDate } from './invoiceDateUtils'

export type DateRange = '7d' | '30d' | '90d' | 'all'

export function getRangeStart(range: DateRange) {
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

export function getInvoiceDashboardMetrics(records: Invoice[], range: DateRange) {
  const paidInvoices = records.filter((invoice) => invoice.status === 'Paid')
  const refundCount = records.filter((invoice) => invoice.status === 'Refunded').length

  return {
    paidRevenue: paidInvoices.reduce((sum, invoice) => sum + invoice.amount, 0),
    activeSubscriptions: paidInvoices.filter((invoice) => invoice.plan.toLowerCase().includes('subscription')).length,
    unpaidCount: records.filter((invoice) => invoice.status === 'Pending invoice').length,
    refundRate: records.length ? (refundCount / records.length) * 100 : 0,
    chartData: getChartData(records, range),
  }
}

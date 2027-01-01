import type { InvoiceStatus } from '@/invoiceTypes'
import './InvoiceStatusBadge.css'

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus | 'Due soon' | 'Overdue' }) {
  const className = status === 'Paid'
    ? 'paid'
    : status === 'Refunded'
      ? 'refunded'
      : status === 'Due soon'
        ? 'due-soon'
        : status === 'Overdue'
          ? 'overdue'
          : 'pending'

  return <span className={`status-badge ${className}`}><i />{status}</span>
}

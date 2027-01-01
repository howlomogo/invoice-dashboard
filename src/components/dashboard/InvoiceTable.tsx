import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Plus } from 'lucide-react'
import type { Invoice } from '@/invoiceTypes'
import { Button } from '@/components/ui/button'
import { InvoicePagination } from './InvoicePagination'
import { InvoiceRowActions } from './InvoiceRowActions'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'
import type { InvoicePageSize } from './invoiceTableConstants'
import './InvoiceTable.css'

export type InvoiceSortKey = 'customer' | 'plan' | 'date' | 'dueDate' | 'id' | 'amount' | 'status'
export type InvoiceSort = { key: InvoiceSortKey; direction: 'asc' | 'desc' }

type InvoiceTableProps = {
  invoices: Invoice[]
  pageInvoices: Invoice[]
  detailInvoiceId: string | null
  invoiceSort: InvoiceSort
  onSort: (key: InvoiceSortKey) => void
  onSelectInvoice: (invoiceId: string) => void
  onCreateInvoice: () => void
  onDuplicateInvoice: (invoice: Invoice) => void
  onSendReminder: (invoice: Invoice) => void
  onDownloadPdf: (invoice: Invoice) => void
  onChangeStatus: (invoice: Invoice, status: 'Paid' | 'Refunded') => void
  onResetFilters: () => void
  savingInvoiceId: string | null
  firstInvoiceNumber: number
  lastInvoiceNumber: number
  pageSize: InvoicePageSize
  onChangePageSize: (value: string) => void
  displayedPage: number
  totalPages: number
  onGoToPage: (page: number) => void
  formatDate: (value: string) => string
  formatCurrency: (value: number) => string
  getDueDate: (date: string, terms: Invoice['paymentTermsDays']) => string
  isDueSoon: (invoice: Invoice) => boolean
  isOverdue: (invoice: Invoice) => boolean
}

export function InvoiceTable({
  invoices,
  pageInvoices,
  detailInvoiceId,
  invoiceSort,
  onSort,
  onSelectInvoice,
  onCreateInvoice,
  onDuplicateInvoice,
  onSendReminder,
  onDownloadPdf,
  onChangeStatus,
  onResetFilters,
  savingInvoiceId,
  firstInvoiceNumber,
  lastInvoiceNumber,
  pageSize,
  onChangePageSize,
  displayedPage,
  totalPages,
  onGoToPage,
  formatDate,
  formatCurrency,
  getDueDate,
  isDueSoon,
  isOverdue,
}: InvoiceTableProps) {
  const [openInvoiceActionId, setOpenInvoiceActionId] = useState<string | null>(null)
  const tableDragRef = useRef<{ pointerId: number; startX: number; scrollLeft: number; dragging: boolean } | null>(null)
  const suppressTableClickRef = useRef(false)

  const handleTablePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    suppressTableClickRef.current = false
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, [role="button"]')) return

    tableDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      scrollLeft: event.currentTarget.scrollLeft,
      dragging: false,
    }
  }

  const handleTablePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = tableDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const delta = event.clientX - drag.startX
    if (!drag.dragging && Math.abs(delta) < 4) return

    if (!drag.dragging) {
      drag.dragging = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.classList.add('is-dragging')
    }

    event.preventDefault()
    event.currentTarget.scrollLeft = drag.scrollLeft - delta
  }

  const handleTablePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = tableDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    if (drag.dragging) {
      suppressTableClickRef.current = true
      event.currentTarget.classList.remove('is-dragging')
    }
    tableDragRef.current = null
  }

  return (
    <section className="workspace-card transactions-card">
      <div className="transactions-heading">
        <div><h2>Recent transactions <span className="count-badge">{invoices.length}</span></h2><p>Keep track of your latest invoices and payments.</p></div>
        <div className="transactions-heading-actions">
          <Button type="button" size="sm" className="create-invoice-button" onClick={onCreateInvoice}>
            <Plus /> Create invoice
          </Button>
        </div>
      </div>
      <div
        className="table-overflow"
        role="region"
        aria-label="Invoice table. Scroll horizontally to see all columns."
        tabIndex={0}
        onPointerDown={handleTablePointerDown}
        onPointerMove={handleTablePointerMove}
        onPointerUp={handleTablePointerEnd}
        onPointerCancel={handleTablePointerEnd}
        onClickCapture={(event) => {
          if (!suppressTableClickRef.current) return
          suppressTableClickRef.current = false
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        <table className="transactions-table">
          <colgroup>
            <col className="customer-column" />
            <col className="plan-column" />
            <col className="issue-date-column" />
            <col className="due-date-column" />
            <col className="invoice-id-column" />
            <col className="amount-column" />
            <col className="status-column" />
            <col className="actions-column" />
          </colgroup>
          <thead>
            <tr>
              <SortableHeader label="Customer" sortKey="customer" sort={invoiceSort} onSort={onSort} />
              <SortableHeader label="Plan / order" sortKey="plan" sort={invoiceSort} onSort={onSort} />
              <SortableHeader label="Issue date" sortKey="date" sort={invoiceSort} onSort={onSort} />
              <SortableHeader label="Due date" sortKey="dueDate" sort={invoiceSort} onSort={onSort} />
              <SortableHeader label="Invoice ID" sortKey="id" sort={invoiceSort} onSort={onSort} />
              <SortableHeader label="Amount" sortKey="amount" sort={invoiceSort} onSort={onSort} className="align-right" />
              <SortableHeader label="Status" sortKey="status" sort={invoiceSort} onSort={onSort} />
              <th><span className="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {invoices.length ? pageInvoices.map((invoice) => (
              <tr
                key={invoice.id}
                className={detailInvoiceId === invoice.id ? 'selected-row' : undefined}
                aria-selected={detailInvoiceId === invoice.id}
                onClick={() => onSelectInvoice(invoice.id)}
              >
                <td>
                  <button
                    type="button"
                    className="customer-select"
                    aria-label={`View invoice ${invoice.id} for ${invoice.customer}`}
                    aria-pressed={detailInvoiceId === invoice.id}
                    onClick={(event) => {
                      event.stopPropagation()
                      onSelectInvoice(invoice.id)
                    }}
                  >
                    <span className={`customer-initials ${invoice.color}`}>{invoice.initials}</span>
                    <strong>{invoice.customer}</strong>
                  </button>
                </td>
                <td className="plan-cell">{invoice.plan}</td>
                <td className="date-cell">{formatDate(invoice.date)}</td>
                <td className="date-cell">{getDueDate(invoice.date, invoice.paymentTermsDays)}</td>
                <td className="id-cell">#{invoice.id}</td>
                <td className="amount-cell">{formatCurrency(invoice.amount)}</td>
                <td>
                  <div className="status-badges">
                    <InvoiceStatusBadge status={invoice.status} />
                    {isDueSoon(invoice) && <InvoiceStatusBadge status="Due soon" />}
                    {isOverdue(invoice) && <InvoiceStatusBadge status="Overdue" />}
                  </div>
                </td>
                <td>
                  <InvoiceRowActions
                    invoice={invoice}
                    isOpen={openInvoiceActionId === invoice.id}
                    isSaving={savingInvoiceId !== null}
                    onToggle={() => setOpenInvoiceActionId((current) => current === invoice.id ? null : invoice.id)}
                    onClose={() => setOpenInvoiceActionId(null)}
                    onSelectInvoice={onSelectInvoice}
                    onDuplicateInvoice={onDuplicateInvoice}
                    onSendReminder={onSendReminder}
                    onDownloadPdf={onDownloadPdf}
                    onChangeStatus={onChangeStatus}
                  />
                </td>
              </tr>
            )) : <tr><td className="empty-table" colSpan={8}>No invoices match these filters. <button type="button" onClick={onResetFilters}>Clear filters</button></td></tr>}
          </tbody>
        </table>
      </div>
      <InvoicePagination
        firstInvoiceNumber={firstInvoiceNumber}
        lastInvoiceNumber={lastInvoiceNumber}
        invoiceCount={invoices.length}
        pageSize={pageSize}
        onChangePageSize={onChangePageSize}
        displayedPage={displayedPage}
        totalPages={totalPages}
        onGoToPage={onGoToPage}
      />
    </section>
  )
}

function SortableHeader({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string
  sortKey: InvoiceSortKey
  sort: InvoiceSort
  onSort: (key: InvoiceSortKey) => void
  className?: string
}) {
  const active = sort.key === sortKey
  return (
    <th className={className} aria-sort={active ? sort.direction === 'asc' ? 'ascending' : 'descending' : undefined}>
      <button type="button" className="sort-header" aria-label={`Sort by ${label}${active ? `, currently ${sort.direction}` : ''}`} onClick={() => onSort(sortKey)}>
        {label}
        <span aria-hidden="true">
          {active ? sort.direction === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : <ArrowUpDown size={12} />}
        </span>
      </button>
    </th>
  )
}


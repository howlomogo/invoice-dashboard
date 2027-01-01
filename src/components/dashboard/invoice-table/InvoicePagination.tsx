import { INVOICE_PAGE_SIZE_OPTIONS } from './invoiceTableConstants'
import type { InvoicePageSize } from './invoiceTableConstants'
import './InvoicePagination.css'

type InvoicePaginationProps = {
  firstInvoiceNumber: number
  lastInvoiceNumber: number
  invoiceCount: number
  pageSize: InvoicePageSize
  onChangePageSize: (value: string) => void
  displayedPage: number
  totalPages: number
  onGoToPage: (page: number) => void
}

export function InvoicePagination({
  firstInvoiceNumber,
  lastInvoiceNumber,
  invoiceCount,
  pageSize,
  onChangePageSize,
  displayedPage,
  totalPages,
  onGoToPage,
}: InvoicePaginationProps) {
  return (
    <div className="table-pagination">
      <span>Showing <strong>{firstInvoiceNumber}–{lastInvoiceNumber}</strong> of <strong>{invoiceCount}</strong> invoices</span>
      <div className="pagination-controls">
        <label className="page-size-control">
          <span>Rows</span>
          <select aria-label="Rows per page" value={pageSize} onChange={(event) => onChangePageSize(event.target.value)}>
            {INVOICE_PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <div className="pagination-buttons">
          <button type="button" aria-label="Previous page" onClick={() => onGoToPage(displayedPage - 1)} disabled={displayedPage <= 1}>‹</button>
          <span>{totalPages ? `${displayedPage} of ${totalPages}` : '0 of 0'}</span>
          <button type="button" aria-label="Next page" onClick={() => onGoToPage(displayedPage + 1)} disabled={!totalPages || displayedPage >= totalPages}>›</button>
        </div>
      </div>
    </div>
  )
}

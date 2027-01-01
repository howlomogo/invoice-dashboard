import {
  Bell,
  CheckCircle2,
  Download,
  LoaderCircle,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import type { Invoice, InvoiceComment, InvoiceStatus, PaymentTermsDays } from '@/invoices/invoiceTypes'
import { InvoiceStatusBadge } from '../InvoiceStatusBadge'
import './InvoiceDetailPanel.css'

type InvoiceDetailPanelProps = {
  invoice: Invoice | null
  hasMatchingInvoices: boolean
  notes: {
    comments: InvoiceComment[]
    draft: string
    onDraftChange: (value: string) => void
    onAdd: () => void
    onDelete: (commentId: string) => void
  }
  status: {
    savingInvoiceId: string | null
    savingInvoiceStatus: 'Paid' | 'Refunded' | null
    isDueSoon: (invoice: Invoice) => boolean
    isOverdue: (invoice: Invoice) => boolean
    onRequestChange: (status: Extract<InvoiceStatus, 'Paid' | 'Refunded'>) => void
  }
  formatters: {
    date: (value: string) => string
    timestamp: (value: string) => string
    currency: (value: number) => string
    dueDate: (date: string, paymentTermsDays: PaymentTermsDays) => string
  }
  actions: {
    onClose: () => void
    onEdit: (invoice: Invoice) => void
    onSendReminder: (invoice: Invoice) => void
    onDownloadPdf: (invoice: Invoice) => void
  }
}

export function InvoiceDetailPanel({
  invoice,
  hasMatchingInvoices,
  notes,
  status,
  formatters,
  actions,
}: InvoiceDetailPanelProps) {
  if (!invoice) {
    return (
      <aside className="workspace-card invoice-detail">
        <div className="detail-empty">
          {hasMatchingInvoices ? 'Select an invoice to view its details.' : 'No invoice matches the current filters.'}
        </div>
      </aside>
    )
  }

  const isSavingInvoice = status.savingInvoiceId === invoice.id

  return (
    <aside className="workspace-card invoice-detail">
      <div className="detail-heading">
        <div><h2>Invoice details</h2><span>#{invoice.id}</span></div>
        <button type="button" aria-label="Close invoice details" onClick={actions.onClose}><X size={17} /></button>
      </div>
      <div className="detail-content">
        <div className="detail-section">
          <span className="detail-label">Customer</span>
          <strong>{invoice.customer}</strong>
          <span className="detail-email">{invoice.email}</span>
        </div>
        <div className="detail-section">
          <span className="detail-label">Status</span>
          <div className="status-summary">
            <div className="status-indicators">
              <InvoiceStatusBadge status={invoice.status} />
              {status.isDueSoon(invoice) && <InvoiceStatusBadge status="Due soon" />}
              {status.isOverdue(invoice) && <InvoiceStatusBadge status="Overdue" />}
            </div>
            {invoice.status === 'Paid' && invoice.paidBy && invoice.paidAt && (
              <div className="status-activity">
                <div>
                  <span>Marked paid by {invoice.paidBy}</span>
                  <time dateTime={invoice.paidAt}>{formatters.timestamp(invoice.paidAt)}</time>
                </div>
              </div>
            )}
            {invoice.status === 'Refunded' && invoice.refundedBy && invoice.refundedAt && (
              <div className="status-activity">
                <div>
                  <span>Marked refunded by {invoice.refundedBy}</span>
                  <time dateTime={invoice.refundedAt}>{formatters.timestamp(invoice.refundedAt)}</time>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="detail-section detail-dates">
          <span className="detail-label">Details</span>
          <div><span>Issued</span><strong>{formatters.date(invoice.date)}</strong></div>
          <div><span>Due</span><strong>{formatters.dueDate(invoice.date, invoice.paymentTermsDays)}</strong></div>
        </div>
        <div className="line-item"><span>{invoice.plan}</span><strong>{formatters.currency(invoice.amount)}</strong></div>
        <div className="totals">
          <div><span>Subtotal</span><span>{formatters.currency(invoice.amount)}</span></div>
          <div className="grand-total"><strong>Total</strong><strong>{formatters.currency(invoice.amount)}</strong></div>
        </div>
        <section className="internal-notes" aria-labelledby={`invoice-notes-heading-${invoice.id}`}>
          <h3 id={`invoice-notes-heading-${invoice.id}`}>Internal notes</h3>
          <label className="visually-hidden" htmlFor={`invoice-note-${invoice.id}`}>Add an internal note</label>
          <textarea
            id={`invoice-note-${invoice.id}`}
            value={notes.draft}
            onChange={(event) => notes.onDraftChange(event.target.value)}
            placeholder="Add a note for your team..."
            rows={4}
          />
          <div className="internal-note-composer-footer">
            <span>Only visible to your team</span>
            <button type="button" onClick={notes.onAdd} disabled={!notes.draft.trim()}>Add note</button>
          </div>
          {notes.comments.length ? (
            <ul className="internal-note-list">
              {notes.comments.map((comment) => (
                <li key={comment.id} className="internal-note-comment">
                  <div className="internal-note-comment-header">
                    <strong>{comment.author}</strong>
                    <time dateTime={comment.createdAt}>{formatters.timestamp(comment.createdAt)}</time>
                    <button
                      type="button"
                      aria-label={`Delete note by ${comment.author}: ${comment.text.slice(0, 40)}`}
                      onClick={() => notes.onDelete(comment.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <p>{comment.text}</p>
                </li>
              ))}
            </ul>
          ) : <p className="internal-note-empty">No notes yet.</p>}
        </section>
      </div>
      <div className="detail-actions">
        {invoice.status === 'Pending invoice' && (
          <div className="detail-action-row">
            <button type="button" className="edit-invoice-button" onClick={() => actions.onEdit(invoice)}>
              <Pencil size={14} /> Edit invoice
            </button>
            <button type="button" className="reminder-button" onClick={() => actions.onSendReminder(invoice)}>
              <Bell size={14} /> Send reminder
            </button>
          </div>
        )}
        {(invoice.status === 'Pending invoice' || (isSavingInvoice && status.savingInvoiceStatus === 'Paid')) && (
          <button
            type="button"
            className="mark-paid-button status-transition-button"
            onClick={() => status.onRequestChange('Paid')}
            disabled={status.savingInvoiceId !== null}
            aria-busy={isSavingInvoice && status.savingInvoiceStatus === 'Paid'}
          >
            {isSavingInvoice && status.savingInvoiceStatus === 'Paid'
              ? <><LoaderCircle size={15} className="loading-icon" /> Saving...</>
              : <><CheckCircle2 size={15} /> Mark as paid</>}
          </button>
        )}
        {(invoice.status === 'Paid' || (isSavingInvoice && invoice.status === 'Refunded')) && (
          <button
            type="button"
            className="mark-refunded-button status-transition-button"
            onClick={() => status.onRequestChange('Refunded')}
            disabled={status.savingInvoiceId !== null}
            aria-busy={isSavingInvoice && status.savingInvoiceStatus === 'Refunded'}
          >
            {isSavingInvoice && status.savingInvoiceStatus === 'Refunded'
              ? <><LoaderCircle size={15} className="loading-icon" /> Saving...</>
              : <><RotateCcw size={15} /> Mark as refunded</>}
          </button>
        )}
        <button type="button" className="download-button" onClick={() => actions.onDownloadPdf(invoice)}>
          <Download size={14} /> Download PDF
        </button>
      </div>
    </aside>
  )
}

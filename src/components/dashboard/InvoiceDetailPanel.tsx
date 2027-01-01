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
import type { Invoice, InvoiceComment, InvoiceStatus, PaymentTermsDays } from '@/invoiceTypes'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'
import './InvoiceDetailPanel.css'

type InvoiceDetailPanelProps = {
  invoice: Invoice | null
  comments: InvoiceComment[]
  commentDraft: string
  savingInvoiceId: string | null
  savingInvoiceStatus: 'Paid' | 'Refunded' | null
  hasMatchingInvoices: boolean
  formatDate: (value: string) => string
  formatTimestamp: (value: string) => string
  formatCurrency: (value: number) => string
  getDueDate: (date: string, paymentTermsDays: PaymentTermsDays) => string
  isDueSoon: (invoice: Invoice) => boolean
  isOverdue: (invoice: Invoice) => boolean
  onClose: () => void
  onCommentDraftChange: (value: string) => void
  onAddComment: () => void
  onDeleteComment: (commentId: string) => void
  onEdit: (invoice: Invoice) => void
  onSendReminder: (invoice: Invoice) => void
  onRequestStatusChange: (status: Extract<InvoiceStatus, 'Paid' | 'Refunded'>) => void
  onDownloadPdf: (invoice: Invoice) => void
}

export function InvoiceDetailPanel({
  invoice,
  comments,
  commentDraft,
  savingInvoiceId,
  savingInvoiceStatus,
  hasMatchingInvoices,
  formatDate,
  formatTimestamp,
  formatCurrency,
  getDueDate,
  isDueSoon,
  isOverdue,
  onClose,
  onCommentDraftChange,
  onAddComment,
  onDeleteComment,
  onEdit,
  onSendReminder,
  onRequestStatusChange,
  onDownloadPdf,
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

  const isSavingInvoice = savingInvoiceId === invoice.id

  return (
    <aside className="workspace-card invoice-detail">
      <div className="detail-heading">
        <div><h2>Invoice details</h2><span>#{invoice.id}</span></div>
        <button type="button" aria-label="Close invoice details" onClick={onClose}><X size={17} /></button>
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
              {isDueSoon(invoice) && <InvoiceStatusBadge status="Due soon" />}
              {isOverdue(invoice) && <InvoiceStatusBadge status="Overdue" />}
            </div>
            {invoice.status === 'Paid' && invoice.paidBy && invoice.paidAt && (
              <div className="status-activity">
                <div>
                  <span>Marked paid by {invoice.paidBy}</span>
                  <time dateTime={invoice.paidAt}>{formatTimestamp(invoice.paidAt)}</time>
                </div>
              </div>
            )}
            {invoice.status === 'Refunded' && invoice.refundedBy && invoice.refundedAt && (
              <div className="status-activity">
                <div>
                  <span>Marked refunded by {invoice.refundedBy}</span>
                  <time dateTime={invoice.refundedAt}>{formatTimestamp(invoice.refundedAt)}</time>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="detail-section detail-dates">
          <span className="detail-label">Details</span>
          <div><span>Issued</span><strong>{formatDate(invoice.date)}</strong></div>
          <div><span>Due</span><strong>{getDueDate(invoice.date, invoice.paymentTermsDays)}</strong></div>
        </div>
        <div className="line-item"><span>{invoice.plan}</span><strong>{formatCurrency(invoice.amount)}</strong></div>
        <div className="totals">
          <div><span>Subtotal</span><span>{formatCurrency(invoice.amount)}</span></div>
          <div className="grand-total"><strong>Total</strong><strong>{formatCurrency(invoice.amount)}</strong></div>
        </div>
        <section className="internal-notes" aria-labelledby={`invoice-notes-heading-${invoice.id}`}>
          <h3 id={`invoice-notes-heading-${invoice.id}`}>Internal notes</h3>
          <label className="visually-hidden" htmlFor={`invoice-note-${invoice.id}`}>Add an internal note</label>
          <textarea
            id={`invoice-note-${invoice.id}`}
            value={commentDraft}
            onChange={(event) => onCommentDraftChange(event.target.value)}
            placeholder="Add a note for your team..."
            rows={4}
          />
          <div className="internal-note-composer-footer">
            <span>Only visible to your team</span>
            <button type="button" onClick={onAddComment} disabled={!commentDraft.trim()}>Add note</button>
          </div>
          {comments.length ? (
            <ul className="internal-note-list">
              {comments.map((comment) => (
                <li key={comment.id} className="internal-note-comment">
                  <div className="internal-note-comment-header">
                    <strong>{comment.author}</strong>
                    <time dateTime={comment.createdAt}>{formatTimestamp(comment.createdAt)}</time>
                    <button
                      type="button"
                      aria-label={`Delete note by ${comment.author}: ${comment.text.slice(0, 40)}`}
                      onClick={() => onDeleteComment(comment.id)}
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
            <button type="button" className="edit-invoice-button" onClick={() => onEdit(invoice)}>
              <Pencil size={14} /> Edit invoice
            </button>
            <button type="button" className="reminder-button" onClick={() => onSendReminder(invoice)}>
              <Bell size={14} /> Send reminder
            </button>
          </div>
        )}
        {(invoice.status === 'Pending invoice' || (isSavingInvoice && savingInvoiceStatus === 'Paid')) && (
          <button
            type="button"
            className="mark-paid-button status-transition-button"
            onClick={() => onRequestStatusChange('Paid')}
            disabled={savingInvoiceId !== null}
            aria-busy={isSavingInvoice && savingInvoiceStatus === 'Paid'}
          >
            {isSavingInvoice && savingInvoiceStatus === 'Paid'
              ? <><LoaderCircle size={15} className="loading-icon" /> Saving...</>
              : <><CheckCircle2 size={15} /> Mark as paid</>}
          </button>
        )}
        {(invoice.status === 'Paid' || (isSavingInvoice && invoice.status === 'Refunded')) && (
          <button
            type="button"
            className="mark-refunded-button status-transition-button"
            onClick={() => onRequestStatusChange('Refunded')}
            disabled={savingInvoiceId !== null}
            aria-busy={isSavingInvoice && savingInvoiceStatus === 'Refunded'}
          >
            {isSavingInvoice && savingInvoiceStatus === 'Refunded'
              ? <><LoaderCircle size={15} className="loading-icon" /> Saving...</>
              : <><RotateCcw size={15} /> Mark as refunded</>}
          </button>
        )}
        <button type="button" className="download-button" onClick={() => onDownloadPdf(invoice)}>
          <Download size={14} /> Download PDF
        </button>
      </div>
    </aside>
  )
}

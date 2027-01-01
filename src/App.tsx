import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Bell,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Download,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Invoice, InvoiceComment, PaymentTermsDays } from './invoiceTypes'
import { dateDaysAgo, getDueDateIso, isDueSoonInvoice, isOverdueInvoice, parseInvoiceDate } from './invoiceDateUtils'
import { useInvoiceFilters, dateRanges, statusOptions } from './hooks/useInvoiceFilters'
import type { DateRange } from './hooks/useInvoiceFilters'
import {
  isValidInvoiceDate,
  loadCreatedInvoices,
  loadInvoiceComments,
  loadInvoiceEdits,
  loadInvoices,
  persistCreatedInvoices,
  persistInvoiceComments,
  persistInvoiceEdits,
  persistInvoiceStatuses,
} from './data/invoiceStorage'
import type { EditableInvoiceDetails } from './data/invoiceStorage'
import { InvoiceTable } from './components/dashboard/InvoiceTable'
import { InvoiceDetailPanel } from './components/dashboard/InvoiceDetailPanel'
import { InvoiceFormFields } from './components/dashboard/InvoiceFormFields'
import { PAYMENT_TERMS_OPTIONS } from './components/dashboard/invoiceFormOptions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Toaster } from '@/components/ui/sonner'
import './App.css'
import { RevenueOverview } from './components/dashboard/RevenueOverview'

type InvoiceEditDraft = Omit<EditableInvoiceDetails, 'amount' | 'paymentTermsDays'> & {
  amount: string
  id: string
  paymentTermsDays: PaymentTermsDays
}

function getInvoiceInitials(name: string) {
  const words = name.trim().split(/\s+/)
  return (words.length > 1
    ? `${words[0][0]}${words[words.length - 1][0]}`
    : words[0].slice(0, 2)).toUpperCase()
}

function formatInvoiceDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(parseInvoiceDate(value))
}

const MOCK_CURRENT_USER = 'Alex Morgan'
const reportStorageError = (message: string) => toast.error(message)

function formatCommentTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function getDueDate(value: string, paymentTermsDays: PaymentTermsDays) {
  const date = parseInvoiceDate(value)
  date.setDate(date.getDate() + paymentTermsDays)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function openInvoiceReminderEmail(invoice: Invoice) {
  const atIndex = invoice.email.lastIndexOf('@')
  const recipient = atIndex > 0 && atIndex < invoice.email.length - 1
    ? `${invoice.email.slice(0, atIndex)}@${invoice.email.slice(atIndex + 1)}.invalid`
    : 'invoice-reminder@example.invalid'
  const dueDate = getDueDate(invoice.date, invoice.paymentTermsDays)
  const subject = `[TEST ONLY] Reminder: invoice ${invoice.id} due ${dueDate}`
  const body = [
    `Hi ${invoice.customer},`,
    '',
    `This is a friendly reminder that invoice ${invoice.id} for ${formatCurrency(invoice.amount)} is due on ${dueDate}.`,
    '',
    'This is a test draft. Its recipient uses the reserved .invalid domain and cannot receive email.',
    '',
    'Please let us know if you have any questions.',
    '',
    'Best,',
    'PulseFlow',
  ].join('\n')

  window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

function escapeCsvCell(value: string) {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replaceAll('"', '""')}"`
}

function downloadInvoicesCsv(invoicesToExport: Invoice[]) {
  if (!invoicesToExport.length) {
    toast.error('There are no invoices matching the current filters to export.')
    return
  }

  const headers = [
    'Invoice ID',
    'Customer',
    'Billing email',
    'Plan / order',
    'Issue date',
    'Due date',
    'Payment terms',
    'Amount (GBP)',
    'Status',
  ]
  const rows = invoicesToExport.map((invoice) => {
    const paymentTermsDays = invoice.paymentTermsDays
    const paymentTermsLabel = PAYMENT_TERMS_OPTIONS.find((option) => option.days === paymentTermsDays)?.label ?? 'Net 14 days'
    return [
      invoice.id,
      invoice.customer,
      invoice.email,
      invoice.plan,
      invoice.date,
      getDueDateIso(invoice.date, paymentTermsDays),
      paymentTermsLabel,
      invoice.amount.toFixed(2),
      invoice.status,
    ]
  })
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n')

  try {
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `invoices-${dateDaysAgo(0)}.csv`
    link.style.display = 'none'
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
    toast.success(`Exported ${invoicesToExport.length} invoices to CSV.`)
  } catch (error) {
    toast.error(error instanceof Error
      ? `Could not export invoices. ${error.message}`
      : 'Could not export invoices.')
  }
}

function downloadInvoicePdf(invoice: Invoice) {
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    toast.error('Allow pop-ups to print and save this invoice as a PDF.')
    return
  }

  const escapeHtml = (value: string) => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

  printWindow.document.write(`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Invoice ${escapeHtml(invoice.id)}</title>
        <style>
          * { box-sizing: border-box; }
          body { margin: 0; padding: 18mm; color: #242838; font: 14px Arial, sans-serif; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 24px; border-bottom: 1px solid #dfe2e9; }
          .brand { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 700; }
          .brand-mark { width: 28px; height: 28px; border-radius: 6px; background: #6756d8; }
          .invoice-title { text-align: right; }
          h1 { margin: 0 0 4px; font-size: 30px; letter-spacing: 1px; }
          .muted { color: #73798a; font-size: 12px; }
          .summary { display: grid; grid-template-columns: 1fr 220px; gap: 32px; padding: 28px 0; }
          .label { color: #73798a; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
          .customer { margin-top: 8px; font-size: 16px; font-weight: 700; }
          .email { margin-top: 5px; color: #73798a; font-size: 12px; }
          .metadata div { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
          .metadata strong { text-align: right; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; }
          th { padding: 12px; color: #73798a; background: #f6f7fa; font-size: 10px; letter-spacing: .08em; text-align: left; text-transform: uppercase; }
          th:last-child, td:last-child { text-align: right; }
          td { padding: 18px 12px; border-bottom: 1px solid #dfe2e9; font-size: 13px; }
          .totals { width: 250px; margin: 20px 0 0 auto; }
          .total-row { display: flex; justify-content: space-between; padding: 8px 0; }
          .grand-total { margin-top: 8px; padding-top: 14px; border-top: 1px solid #cfd4df; font-size: 16px; font-weight: 700; }
          .footer { display: flex; justify-content: space-between; margin-top: 100px; color: #73798a; font-size: 11px; }
          @page { size: A4; margin: 0; }
          @media print { body { min-height: 297mm; } }
        </style>
      </head>
      <body>
        <header class="header">
          <div class="brand"><span class="brand-mark"></span><span>PulseFlow</span></div>
          <div class="invoice-title"><h1>INVOICE</h1><span class="muted">#${escapeHtml(invoice.id)}</span></div>
        </header>
        <main>
          <section class="summary">
            <div>
              <div class="label">Bill to</div>
              <div class="customer">${escapeHtml(invoice.customer)}</div>
              <div class="email">${escapeHtml(invoice.email)}</div>
            </div>
            <div class="metadata">
              <div><span class="label">Status</span><strong>${escapeHtml(invoice.status)}</strong></div>
              <div><span class="label">Issue date</span><strong>${escapeHtml(formatInvoiceDate(invoice.date))}</strong></div>
              <div><span class="label">Due date</span><strong>${escapeHtml(getDueDate(invoice.date, invoice.paymentTermsDays))}</strong></div>
            </div>
          </section>
          <table>
            <thead><tr><th>Description</th><th>Amount</th></tr></thead>
            <tbody><tr><td>${escapeHtml(invoice.plan)}</td><td>${escapeHtml(formatCurrency(invoice.amount))}</td></tr></tbody>
          </table>
          <section class="totals">
            <div class="total-row"><span>Subtotal</span><strong>${escapeHtml(formatCurrency(invoice.amount))}</strong></div>
            <div class="total-row grand-total"><span>Total</span><span>${escapeHtml(formatCurrency(invoice.amount))}</span></div>
          </section>
        </main>
        <footer class="footer"><span>Thank you for your business.</span><span>PulseFlow</span></footer>
      </body>
    </html>`)
  printWindow.document.close()
  printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true })
  printWindow.focus()
  printWindow.print()
}

const MOCK_SAVE_FAILURE_RATE = 0

function saveInvoiceStatus(invoiceId: string) {
  return new Promise<void>((resolve, reject) => {
    window.setTimeout(() => {
      if (Math.random() < MOCK_SAVE_FAILURE_RATE) {
        reject(new Error(`Could not save ${invoiceId}.`))
        return
      }
      resolve()
    }, 450)
  })
}

function App() {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)
  const [invoiceData, setInvoiceData] = useState<Invoice[]>([])
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(true)
  const [invoiceLoadError, setInvoiceLoadError] = useState<string | null>(null)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [duplicateSourceInvoiceId, setDuplicateSourceInvoiceId] = useState<string | null>(null)
  const [createCustomer, setCreateCustomer] = useState('')
  const [createEmail, setCreateEmail] = useState('')
  const [createPlan, setCreatePlan] = useState('')
  const [createAmount, setCreateAmount] = useState('')
  const [createPaymentTermsDays, setCreatePaymentTermsDays] = useState<PaymentTermsDays>(14)
  const [editDraft, setEditDraft] = useState<InvoiceEditDraft | null>(null)
  const [createDate, setCreateDate] = useState(() => dateDaysAgo(0))
  const [invoiceComments, setInvoiceComments] = useState<Record<string, InvoiceComment[]>>(
    () => loadInvoiceComments(MOCK_CURRENT_USER, reportStorageError),
  )
  const [invoiceCommentDrafts, setInvoiceCommentDrafts] = useState<Record<string, string>>({})
  const [savingInvoiceId, setSavingInvoiceId] = useState<string | null>(null)
  const [savingInvoiceStatus, setSavingInvoiceStatus] = useState<'Paid' | 'Refunded' | null>(null)
  const [pendingStatusConfirmation, setPendingStatusConfirmation] = useState<'Paid' | 'Refunded' | null>(null)
  const {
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
  } = useInvoiceFilters(invoiceData)

  useEffect(() => {
    let active = true
    loadInvoices(MOCK_CURRENT_USER, reportStorageError)
      .then((records) => {
        if (!active) return
        setInvoiceData(records)
        setSelectedInvoiceId(records[0]?.id ?? null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setInvoiceLoadError(error instanceof Error ? error.message : 'An unexpected error occurred.')
      })
      .finally(() => {
        if (active) setIsLoadingInvoices(false)
      })
    return () => {
      active = false
    }
  }, [])

  const updateInvoiceStatus = async (status: 'Paid' | 'Refunded') => {
    const requiredStatus = status === 'Paid' ? 'Pending invoice' : 'Paid'
    if (!detailInvoice || detailInvoice.status !== requiredStatus || savingInvoiceId) return

    const invoiceBeingUpdated = detailInvoice
    const previousInvoices = invoiceData
    const statusChangedAt = new Date().toISOString()
    const updatedInvoices = invoiceData.map((invoice): Invoice =>
      invoice.id === invoiceBeingUpdated.id
        ? {
          ...invoice,
          status,
          paidBy: status === 'Paid' ? MOCK_CURRENT_USER : undefined,
          paidAt: status === 'Paid' ? statusChangedAt : undefined,
          refundedBy: status === 'Refunded' ? MOCK_CURRENT_USER : undefined,
          refundedAt: status === 'Refunded' ? statusChangedAt : undefined,
        }
        : invoice,
    )
    setSavingInvoiceId(invoiceBeingUpdated.id)
    setSavingInvoiceStatus(status)
    setInvoiceData(updatedInvoices)
    try {
      await saveInvoiceStatus(invoiceBeingUpdated.id)
      persistInvoiceStatuses(updatedInvoices)
      toast.success(`Invoice ${invoiceBeingUpdated.id} marked as ${status.toLowerCase()}.`)
    } catch (error) {
      setInvoiceData(previousInvoices)
      toast.error(error instanceof Error
        ? `${error.message} The change was reverted.`
        : 'Could not save the invoice. The change was reverted.')
    } finally {
      setSavingInvoiceId(null)
      setSavingInvoiceStatus(null)
    }
  }

  const detailInvoice = selectedInvoiceId
    ? pageInvoices.find((invoice) => invoice.id === selectedInvoiceId) ?? pageInvoices[0]
    : null
  const commentDraft = detailInvoice ? invoiceCommentDrafts[detailInvoice.id] ?? '' : ''
  const invoiceCommentsForDetail = detailInvoice ? invoiceComments[detailInvoice.id] ?? [] : []

  const addInvoiceComment = () => {
    if (!detailInvoice || !commentDraft.trim()) return

    const invoiceId = detailInvoice.id
    const comment: InvoiceComment = {
      id: window.crypto.randomUUID(),
      text: commentDraft.trim(),
      author: 'Alex Morgan',
      createdAt: new Date().toISOString(),
    }
    const nextComments = {
      ...invoiceComments,
      [invoiceId]: [comment, ...(invoiceComments[invoiceId] ?? [])],
    }

    try {
      persistInvoiceComments(nextComments)
      setInvoiceComments(nextComments)
      setInvoiceCommentDrafts((drafts) => ({ ...drafts, [invoiceId]: '' }))
      toast.success('Internal note added.')
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not add the internal note. ${error.message}`
        : 'Could not add the internal note.')
    }
  }

  const deleteInvoiceComment = (commentId: string) => {
    if (!detailInvoice) return

    const invoiceId = detailInvoice.id
    const remainingComments = (invoiceComments[invoiceId] ?? []).filter((comment) => comment.id !== commentId)
    const nextComments = { ...invoiceComments }
    if (remainingComments.length) nextComments[invoiceId] = remainingComments
    else delete nextComments[invoiceId]

    try {
      persistInvoiceComments(nextComments)
      setInvoiceComments(nextComments)
      toast.success('Internal note deleted.')
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not delete the internal note. ${error.message}`
        : 'Could not delete the internal note.')
    }
  }

  const resetCreateForm = () => {
    setCreateCustomer('')
    setCreateEmail('')
    setCreatePlan('')
    setCreateAmount('')
    setCreatePaymentTermsDays(14)
    setCreateDate(dateDaysAgo(0))
  }

  const openDuplicateInvoiceDraft = (invoice: Invoice) => {
    resetCreateForm()
    setCreateCustomer(invoice.customer)
    setCreateEmail(invoice.email)
    setCreatePlan(invoice.plan)
    setCreateAmount(String(invoice.amount))
    setCreatePaymentTermsDays(invoice.paymentTermsDays)
    setDuplicateSourceInvoiceId(invoice.id)
    setCreateDialogOpen(true)
  }

  const createInvoice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const amount = Number(createAmount)
    if (!createCustomer.trim() || !createEmail.trim() || !createPlan.trim() || !createDate || !Number.isFinite(amount) || amount <= 0) {
      toast.error('Complete all fields with a valid amount.')
      return
    }

    const highestSequence = invoiceData.reduce((highest, invoice) => {
      const match = invoice.id.match(/^INV-\d{4}-(\d+)$/)
      return match ? Math.max(highest, Number(match[1])) : highest
    }, 0)
    const year = Number(createDate.slice(0, 4))
    const id = `INV-${year}-${String(highestSequence + 1).padStart(3, '0')}`
    const invoice: Invoice = {
      customer: createCustomer.trim(),
      email: createEmail.trim(),
      initials: getInvoiceInitials(createCustomer),
      plan: createPlan.trim(),
      date: createDate,
      id,
      amount,
      paymentTermsDays: createPaymentTermsDays,
      status: 'Pending invoice',
      color: 'violet',
    }

    const createdInvoices = [...loadCreatedInvoices(reportStorageError), invoice]
    const nextInvoices = [...invoiceData, invoice].sort((left, right) =>
      right.date.localeCompare(left.date) || right.id.localeCompare(left.id),
    )
    try {
      persistCreatedInvoices(createdInvoices)
      persistInvoiceStatuses(nextInvoices)
      setInvoiceData(nextInvoices)
      setCreateDialogOpen(false)
      setDuplicateSourceInvoiceId(null)
      resetCreateForm()
      setSearchInput('')
      updateFilters({ search: '', statuses: [], dateRange: 'all' })
      setSelectedInvoiceId(invoice.id)
      toast.success(`Invoice ${invoice.id} created.`)
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not create the invoice. ${error.message}`
        : 'Could not create the invoice.')
    }
  }

  const startEditingInvoice = (invoice: Invoice) => {
    if (invoice.status !== 'Pending invoice') return
    setEditDraft({
      id: invoice.id,
      customer: invoice.customer,
      email: invoice.email,
      initials: invoice.initials,
      plan: invoice.plan,
      date: invoice.date,
      amount: String(invoice.amount),
      paymentTermsDays: invoice.paymentTermsDays,
    })
  }

  const saveInvoiceEdits = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editDraft) return

    const originalInvoice = invoiceData.find((invoice) => invoice.id === editDraft.id)
    if (!originalInvoice || originalInvoice.status !== 'Pending invoice') {
      toast.error('Only pending invoices can be edited.')
      setEditDraft(null)
      return
    }

    const amount = Number(editDraft.amount)
    if (!editDraft.customer.trim() ||
      !editDraft.email.trim() ||
      !editDraft.plan.trim() ||
      !isValidInvoiceDate(editDraft.date) ||
      !Number.isFinite(amount) ||
      amount <= 0) {
      toast.error('Complete all fields with a valid amount.')
      return
    }

    const details: EditableInvoiceDetails = {
      customer: editDraft.customer.trim(),
      email: editDraft.email.trim(),
      initials: getInvoiceInitials(editDraft.customer),
      plan: editDraft.plan,
      date: editDraft.date,
      amount,
      paymentTermsDays: editDraft.paymentTermsDays,
    }
    const nextInvoices = invoiceData
      .map((invoice): Invoice => invoice.id === editDraft.id ? { ...invoice, ...details } : invoice)
      .sort((left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id))
    const nextEdits = { ...loadInvoiceEdits(reportStorageError), [editDraft.id]: details }

    try {
      persistInvoiceEdits(nextEdits)
      setInvoiceData(nextInvoices)
      setEditDraft(null)
      toast.success(`Invoice ${editDraft.id} updated.`)
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not save invoice changes. ${error.message}`
        : 'Could not save invoice changes.')
    }
  }

  if (isLoadingInvoices) {
    return (
      <div className="dashboard-shell">
        <main aria-busy="true" aria-live="polite">Preparing demo invoices...</main>
        <Toaster position="bottom-right" />
      </div>
    )
  }
  if (invoiceLoadError) {
    return (
      <div className="dashboard-shell">
        <main role="alert">
          <p>Could not load demo invoices. {invoiceLoadError}</p>
          <button type="button" onClick={() => window.location.reload()}>Reload page</button>
        </main>
        <Toaster position="bottom-right" />
      </div>
    )
  }

  return (
    <div className="dashboard-shell">
      <header className="workspace-header">
        <a className="wordmark" href="/" aria-label="PulseFlow home">
          <span className="wordmark-icon"><Sparkles size={17} fill="currentColor" /></span>
          <span>PulseFlow</span>
        </a>
        <span className="header-divider" />
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <span>Operations</span><span className="breadcrumb-slash">/</span><strong>Transactions</strong>
        </nav>
        <div className="header-tools">
          <button type="button" className="header-icon" aria-label="Notifications"><Bell size={17} /></button>
          <button type="button" className="header-icon" aria-label="Help"><CircleHelp size={17} /></button>
          <div className="user-avatar">AM</div>
          <span className="user-name">{MOCK_CURRENT_USER}</span>
        </div>
      </header>

      <div className="filter-bar">
        <label className="search-control">
          <span>Search customers, companies, invoice IDs...</span>
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              aria-label="Search customers, companies, invoice IDs"
              placeholder="Search invoices"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            {searchInput && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearchInput('')}><X size={14} /></button>}
          </div>
        </label>
        <div className="date-control">
          <span>Date range</span>
          <label className="control-select">
            <CalendarDays size={15} />
            <select aria-label="Date range" value={filters.dateRange} onChange={(event) => updateFilters({ dateRange: event.target.value as DateRange })}>
              {dateRanges.map((range) => <option key={range.value} value={range.value}>{range.label}</option>)}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        <div className="status-control">
          <span>Status</span>
          <div className="status-options">
            <button type="button" className={`filter-chip${filters.statuses.length === 0 ? ' selected' : ''}`} aria-pressed={filters.statuses.length === 0} onClick={() => updateFilters({ statuses: [] })}>All</button>
            {statusOptions.map((option) => (
              <button
                type="button"
                key={option.key}
                className={`filter-chip${filters.statuses.includes(option.key) ? ' selected' : ''}`}
                aria-pressed={filters.statuses.includes(option.key)}
                onClick={() => toggleStatus(option.key)}
              >
                <i className={`mini-dot ${option.dot}`} />{option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="filter-actions">
          <button type="button" className="small-button" onClick={resetFilters}>Reset filters</button>
          <button type="button" className="small-button export-button" onClick={() => downloadInvoicesCsv(filteredInvoices)}><Download size={14} /> Export CSV</button>
        </div>
      </div>

      <div className="dashboard-layout">
        <main className="dashboard-main">
          <RevenueOverview
            paidRevenue={paidRevenue}
            activeSubscriptions={activeSubscriptions}
            unpaidCount={unpaidCount}
            refundRate={refundRate}
            chartData={chartData}
            chartSubtitle={filters.dateRange === 'all'
              ? 'Monthly revenue across all matching invoices'
              : 'Daily revenue from invoices matching your filters'}
            formatCurrency={formatCurrency}
          />

          <InvoiceTable
            invoices={filteredInvoices}
            pageInvoices={pageInvoices}
            detailInvoiceId={detailInvoice?.id ?? null}
            invoiceSort={invoiceSort}
            onSort={toggleInvoiceSort}
            onSelectInvoice={setSelectedInvoiceId}
            onCreateInvoice={() => setCreateDialogOpen(true)}
            onDuplicateInvoice={openDuplicateInvoiceDraft}
            onSendReminder={openInvoiceReminderEmail}
            onDownloadPdf={downloadInvoicePdf}
            onChangeStatus={(invoice, status) => {
              setSelectedInvoiceId(invoice.id)
              setPendingStatusConfirmation(status)
            }}
            onResetFilters={resetFilters}
            savingInvoiceId={savingInvoiceId}
            firstInvoiceNumber={firstInvoiceNumber}
            lastInvoiceNumber={lastInvoiceNumber}
            pageSize={pageSize}
            onChangePageSize={changePageSize}
            displayedPage={displayedPage}
            totalPages={totalPages}
            onGoToPage={(page) => setSelectedInvoiceId(goToPage(page)?.id ?? null)}
            formatDate={formatInvoiceDate}
            formatCurrency={formatCurrency}
            getDueDate={getDueDate}
            isDueSoon={isDueSoonInvoice}
            isOverdue={isOverdueInvoice}
          />
        </main>

        <InvoiceDetailPanel
          invoice={detailInvoice}
          comments={invoiceCommentsForDetail}
          commentDraft={commentDraft}
          savingInvoiceId={savingInvoiceId}
          savingInvoiceStatus={savingInvoiceStatus}
          hasMatchingInvoices={filteredInvoices.length > 0}
          formatDate={formatInvoiceDate}
          formatTimestamp={formatCommentTimestamp}
          formatCurrency={formatCurrency}
          getDueDate={getDueDate}
          isDueSoon={isDueSoonInvoice}
          isOverdue={isOverdueInvoice}
          onClose={() => setSelectedInvoiceId(null)}
          onCommentDraftChange={(value) => {
            if (detailInvoice) {
              setInvoiceCommentDrafts((drafts) => ({ ...drafts, [detailInvoice.id]: value }))
            }
          }}
          onAddComment={addInvoiceComment}
          onDeleteComment={deleteInvoiceComment}
          onEdit={startEditingInvoice}
          onSendReminder={openInvoiceReminderEmail}
          onRequestStatusChange={setPendingStatusConfirmation}
          onDownloadPdf={downloadInvoicePdf}
        />
        {detailInvoice && <>
          <Dialog
            open={pendingStatusConfirmation !== null}
            onOpenChange={(open) => {
              if (!open) setPendingStatusConfirmation(null)
            }}
          >
            <DialogContent className="invoice-status-dialog">
              <DialogHeader>
                <DialogTitle>{pendingStatusConfirmation === 'Paid' ? 'Confirm payment' : 'Confirm refund'}</DialogTitle>
                <DialogDescription>
                  {pendingStatusConfirmation === 'Paid'
                    ? `Mark invoice ${detailInvoice.id} (${formatCurrency(detailInvoice.amount)}) as paid? This updates dashboard totals but does not process a payment.`
                    : `Mark invoice ${detailInvoice.id} (${formatCurrency(detailInvoice.amount)}) as refunded? This updates dashboard totals but does not issue a real refund.`}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
                <Button
                  variant={pendingStatusConfirmation === 'Refunded' ? 'destructive' : 'default'}
                  className={`dialog-action-button ${pendingStatusConfirmation === 'Paid' ? 'confirm-paid-button' : 'confirm-refund-button'}`}
                  disabled={savingInvoiceId !== null}
                  onClick={() => {
                    if (!pendingStatusConfirmation) return
                    updateInvoiceStatus(pendingStatusConfirmation)
                    setPendingStatusConfirmation(null)
                  }}
                >
                  {pendingStatusConfirmation === 'Paid' ? 'Confirm as paid' : 'Confirm refund'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog
            open={editDraft !== null}
            onOpenChange={(open) => {
              if (!open) setEditDraft(null)
            }}
          >
            {editDraft && (
              <DialogContent className="edit-invoice-dialog">
                <DialogHeader>
                  <DialogTitle>Edit invoice</DialogTitle>
                  <DialogDescription>Only pending invoices can be edited. Changes are saved on this device.</DialogDescription>
                </DialogHeader>
                <form className="create-invoice-form" onSubmit={saveInvoiceEdits}>
                  <InvoiceFormFields
                    values={editDraft}
                    onChange={{
                      customer: (customer) => setEditDraft((draft) => draft ? { ...draft, customer } : null),
                      email: (email) => setEditDraft((draft) => draft ? { ...draft, email } : null),
                      plan: (plan) => setEditDraft((draft) => draft ? { ...draft, plan } : null),
                      amount: (amount) => setEditDraft((draft) => draft ? { ...draft, amount } : null),
                      date: (date) => setEditDraft((draft) => draft ? { ...draft, date } : null),
                      paymentTermsDays: (paymentTermsDays) => setEditDraft((draft) => draft ? { ...draft, paymentTermsDays } : null),
                    }}
                  />
                  <DialogFooter>
                    <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
                    <Button type="submit" className="create-invoice-button dialog-action-button">Save changes</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            )}
          </Dialog>
        </>}
      </div>
      <Dialog
        open={createDialogOpen}
        onOpenChange={(open) => {
          setCreateDialogOpen(open)
          if (!open && duplicateSourceInvoiceId) {
            setDuplicateSourceInvoiceId(null)
            resetCreateForm()
          }
        }}
      >
        <DialogContent className="create-invoice-dialog">
          <DialogHeader>
            <DialogTitle>{duplicateSourceInvoiceId ? 'Duplicate invoice as draft' : 'Create invoice'}</DialogTitle>
            <DialogDescription>
              {duplicateSourceInvoiceId
                ? 'Review the copied details. Saving creates a new pending invoice dated today.'
                : 'Add an invoice without processing a payment or generating a PDF.'}
            </DialogDescription>
          </DialogHeader>
          <form className="create-invoice-form" onSubmit={createInvoice}>
            <InvoiceFormFields
              values={{
                customer: createCustomer,
                email: createEmail,
                plan: createPlan,
                amount: createAmount,
                date: createDate,
                paymentTermsDays: createPaymentTermsDays,
              }}
              onChange={{
                customer: setCreateCustomer,
                email: setCreateEmail,
                plan: setCreatePlan,
                amount: setCreateAmount,
                date: setCreateDate,
                paymentTermsDays: setCreatePaymentTermsDays,
              }}
              showPlanPlaceholder
              customerPlaceholder="Acme Studio"
              emailPlaceholder="billing@acme.com"
              amountPlaceholder="0.00"
            />
            <DialogFooter>
              <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
              <Button type="submit" className="create-invoice-button dialog-action-button">
                {duplicateSourceInvoiceId ? 'Create duplicate' : 'Create invoice'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <footer className="workspace-footer"><span>PulseFlow · Invoice operations</span><span>All data shown is sample data</span></footer>
      <Toaster position="bottom-right" />
    </div>
  )
}

export default App

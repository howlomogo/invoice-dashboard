import { useEffect, useState } from 'react'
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
import type { Invoice, PaymentTermsDays } from './invoiceTypes'
import { isDueSoonInvoice, isOverdueInvoice, parseInvoiceDate } from './invoiceDateUtils'
import { downloadInvoicePdf, downloadInvoicesCsv } from './invoiceExports'
import { buildInvoiceReminderMailto } from './invoiceReminder'
import { useInvoiceFilters, dateRanges, statusOptions } from './hooks/useInvoiceFilters'
import type { DateRange } from './hooks/useInvoiceFilters'
import { useInvoiceComments } from './hooks/useInvoiceComments'
import { useInvoiceCreation } from './hooks/useInvoiceCreation'
import { useInvoiceEditing } from './hooks/useInvoiceEditing'
import { useInvoiceStatus } from './hooks/useInvoiceStatus'
import { loadInvoices } from './data/invoiceStorage'
import { InvoiceTable } from './components/dashboard/InvoiceTable'
import { InvoiceDetailPanel } from './components/dashboard/InvoiceDetailPanel'
import { InvoiceFormFields } from './components/dashboard/InvoiceFormFields'
import { InvoiceStatusConfirmationDialog } from './components/dashboard/InvoiceStatusConfirmationDialog'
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
  window.location.href = buildInvoiceReminderMailto(invoice, { formatCurrency, getDueDate })
}

function App() {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)
  const [invoiceData, setInvoiceData] = useState<Invoice[]>([])
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(true)
  const [invoiceLoadError, setInvoiceLoadError] = useState<string | null>(null)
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

  const invoiceCreation = useInvoiceCreation(
    invoiceData,
    setInvoiceData,
    (invoiceId) => {
      setSearchInput('')
      updateFilters({ search: '', statuses: [], dateRange: 'all' })
      setSelectedInvoiceId(invoiceId)
    },
    reportStorageError,
  )
  const invoiceEditing = useInvoiceEditing(invoiceData, setInvoiceData, reportStorageError)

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

  const detailInvoice = selectedInvoiceId
    ? pageInvoices.find((invoice) => invoice.id === selectedInvoiceId) ?? pageInvoices[0]
    : null
  const { savingInvoiceId, savingInvoiceStatus, updateInvoiceStatus } = useInvoiceStatus(
    invoiceData,
    setInvoiceData,
    detailInvoice,
    MOCK_CURRENT_USER,
  )
  const {
    comments: invoiceCommentsForDetail,
    commentDraft,
    setCommentDraft,
    addComment,
    deleteComment,
  } = useInvoiceComments(detailInvoice?.id ?? null, MOCK_CURRENT_USER)

  const exportFilteredInvoices = () => downloadInvoicesCsv(
    filteredInvoices,
    reportStorageError,
    (count) => toast.success(`Exported ${count} invoices to CSV.`),
  )
  const downloadPdf = (invoice: Invoice) => downloadInvoicePdf(
    invoice,
    { formatDate: formatInvoiceDate, formatCurrency, getDueDate },
    reportStorageError,
  )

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
          <button type="button" className="small-button export-button" onClick={exportFilteredInvoices}><Download size={14} /> Export CSV</button>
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
            onCreateInvoice={invoiceCreation.openDialog}
            onDuplicateInvoice={invoiceCreation.openDuplicateDraft}
            onSendReminder={openInvoiceReminderEmail}
            onDownloadPdf={downloadPdf}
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
          hasMatchingInvoices={filteredInvoices.length > 0}
          notes={{
            comments: invoiceCommentsForDetail,
            draft: commentDraft,
            onDraftChange: setCommentDraft,
            onAdd: addComment,
            onDelete: deleteComment,
          }}
          status={{
            savingInvoiceId,
            savingInvoiceStatus,
            isDueSoon: isDueSoonInvoice,
            isOverdue: isOverdueInvoice,
            onRequestChange: setPendingStatusConfirmation,
          }}
          formatters={{
            date: formatInvoiceDate,
            timestamp: formatCommentTimestamp,
            currency: formatCurrency,
            dueDate: getDueDate,
          }}
          actions={{
            onClose: () => setSelectedInvoiceId(null),
            onEdit: invoiceEditing.startEditing,
            onSendReminder: openInvoiceReminderEmail,
            onDownloadPdf: downloadPdf,
          }}
        />
        {detailInvoice && <>
          <InvoiceStatusConfirmationDialog
            invoice={detailInvoice}
            status={pendingStatusConfirmation}
            savingInvoiceId={savingInvoiceId}
            formatCurrency={formatCurrency}
            onOpenChange={(open) => {
              if (!open) setPendingStatusConfirmation(null)
            }}
            onConfirm={(status) => {
              updateInvoiceStatus(status)
              setPendingStatusConfirmation(null)
            }}
          />
          <Dialog
            open={invoiceEditing.draft !== null}
            onOpenChange={(open) => {
              if (!open) invoiceEditing.close()
            }}
          >
            {invoiceEditing.draft && (
              <DialogContent className="edit-invoice-dialog">
                <DialogHeader>
                  <DialogTitle>Edit invoice</DialogTitle>
                  <DialogDescription>Only pending invoices can be edited. Changes are saved on this device.</DialogDescription>
                </DialogHeader>
                <form className="create-invoice-form" onSubmit={invoiceEditing.save}>
                  <InvoiceFormFields
                    values={invoiceEditing.draft}
                    onChange={invoiceEditing.onChange}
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
        open={invoiceCreation.dialogOpen}
        onOpenChange={invoiceCreation.onDialogOpenChange}
      >
        <DialogContent className="create-invoice-dialog">
          <DialogHeader>
            <DialogTitle>{invoiceCreation.duplicateSourceInvoiceId ? 'Duplicate invoice as draft' : 'Create invoice'}</DialogTitle>
            <DialogDescription>
              {invoiceCreation.duplicateSourceInvoiceId
                ? 'Review the copied details. Saving creates a new pending invoice dated today.'
                : 'Add an invoice without processing a payment or generating a PDF.'}
            </DialogDescription>
          </DialogHeader>
          <form className="create-invoice-form" onSubmit={invoiceCreation.submit}>
            <InvoiceFormFields
              values={invoiceCreation.values}
              onChange={invoiceCreation.onChange}
              showPlanPlaceholder
              customerPlaceholder="Acme Studio"
              emailPlaceholder="billing@acme.com"
              amountPlaceholder="0.00"
            />
            <DialogFooter>
              <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
              <Button type="submit" className="create-invoice-button dialog-action-button">
                {invoiceCreation.duplicateSourceInvoiceId ? 'Create duplicate' : 'Create invoice'}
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

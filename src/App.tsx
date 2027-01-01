import { toast } from 'sonner'
import type { Invoice } from './invoices/invoiceTypes'
import { isDueSoonInvoice, isOverdueInvoice } from './invoices/invoiceDateUtils'
import { downloadInvoicePdf, downloadInvoicesCsv } from './invoices/invoiceExports'
import { formatCommentTimestamp, formatCurrency, formatInvoiceDate, getDueDate } from './invoices/invoiceFormatters'
import { buildInvoiceReminderMailto } from './invoices/invoiceReminder'
import { useInvoiceFilters } from './hooks/useInvoiceFilters'
import { useInvoiceComments } from './hooks/useInvoiceComments'
import { useInvoiceCreation } from './hooks/useInvoiceCreation'
import { useInvoiceEditing } from './hooks/useInvoiceEditing'
import { useInvoiceStatus } from './hooks/useInvoiceStatus'
import { useInvoiceData } from './hooks/useInvoiceData'
import { useInvoiceSelection } from './hooks/useInvoiceSelection'
import { InvoiceTable } from './components/dashboard/invoice-table/InvoiceTable'
import { InvoiceCreationDialog } from './components/dashboard/invoice-details/InvoiceManagementDialogs'
import { InvoiceDetailWorkspace } from './components/dashboard/invoice-details/InvoiceDetailWorkspace'
import { InvoiceLoadErrorState, InvoiceLoadingState } from './components/dashboard/InvoiceDataState'
import { DashboardHeader } from './components/dashboard/DashboardHeader'
import { DashboardFilterBar } from './components/dashboard/DashboardFilterBar'
import { Toaster } from '@/components/ui/sonner'
import './App.css'
import { RevenueOverview } from './components/dashboard/revenue/RevenueOverview'

const MOCK_CURRENT_USER = 'Alex Morgan'
const MOCK_CURRENT_USER_INITIALS = 'AM'
const reportStorageError = (message: string) => toast.error(message)

function openInvoiceReminderEmail(invoice: Invoice) {
  window.location.href = buildInvoiceReminderMailto(invoice, { formatCurrency, getDueDate })
}

function App() {
  const { selectedInvoiceId, setSelectedInvoiceId, selectInitialInvoice } = useInvoiceSelection()
  const {
    invoices: invoiceData,
    setInvoices: setInvoiceData,
    isLoading: isLoadingInvoices,
    loadError: invoiceLoadError,
  } = useInvoiceData(MOCK_CURRENT_USER, selectInitialInvoice, reportStorageError)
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

  const detailInvoice = selectedInvoiceId
    ? pageInvoices.find((invoice) => invoice.id === selectedInvoiceId) ?? pageInvoices[0]
    : null
  const {
    savingInvoiceId,
    savingInvoiceStatus,
    pendingStatusConfirmation,
    requestStatusConfirmation,
    dismissStatusConfirmation,
    confirmStatusChange,
  } = useInvoiceStatus(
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

  if (isLoadingInvoices) return <InvoiceLoadingState />
  if (invoiceLoadError) return <InvoiceLoadErrorState error={invoiceLoadError} />

  return (
    <div className="dashboard-shell">
      <DashboardHeader userName={MOCK_CURRENT_USER} userInitials={MOCK_CURRENT_USER_INITIALS} />

      <DashboardFilterBar
        filters={filters}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        onDateRangeChange={(dateRange) => updateFilters({ dateRange })}
        onToggleStatus={toggleStatus}
        onClearStatuses={() => updateFilters({ statuses: [] })}
        onResetFilters={resetFilters}
        onExport={exportFilteredInvoices}
      />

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
            data={{
              invoices: filteredInvoices,
              pageInvoices,
              detailInvoiceId: detailInvoice?.id ?? null,
            }}
            sorting={{ invoiceSort, onSort: toggleInvoiceSort }}
            actions={{
              onSelectInvoice: setSelectedInvoiceId,
              onCreateInvoice: invoiceCreation.openDialog,
              onDuplicateInvoice: invoiceCreation.openDuplicateDraft,
              onSendReminder: openInvoiceReminderEmail,
              onDownloadPdf: downloadPdf,
              onChangeStatus: (invoice, status) => {
                setSelectedInvoiceId(invoice.id)
                requestStatusConfirmation(status)
              },
              onResetFilters: resetFilters,
            }}
            savingInvoiceId={savingInvoiceId}
            pagination={{
              firstInvoiceNumber,
              lastInvoiceNumber,
              pageSize,
              onChangePageSize: changePageSize,
              displayedPage,
              totalPages,
              onGoToPage: (page) => setSelectedInvoiceId(goToPage(page)?.id ?? null),
            }}
            formatters={{
              formatDate: formatInvoiceDate,
              formatCurrency,
              getDueDate,
              isDueSoon: isDueSoonInvoice,
              isOverdue: isOverdueInvoice,
            }}
          />
        </main>

        <InvoiceDetailWorkspace
          panel={{
            invoice: detailInvoice,
            hasMatchingInvoices: filteredInvoices.length > 0,
            notes: {
              comments: invoiceCommentsForDetail,
              draft: commentDraft,
              onDraftChange: setCommentDraft,
              onAdd: addComment,
              onDelete: deleteComment,
            },
            status: {
              savingInvoiceId,
              savingInvoiceStatus,
              isDueSoon: isDueSoonInvoice,
              isOverdue: isOverdueInvoice,
              onRequestChange: requestStatusConfirmation,
            },
            formatters: {
              date: formatInvoiceDate,
              timestamp: formatCommentTimestamp,
              currency: formatCurrency,
              dueDate: getDueDate,
            },
            actions: {
              onClose: () => setSelectedInvoiceId(null),
              onEdit: invoiceEditing.startEditing,
              onSendReminder: openInvoiceReminderEmail,
              onDownloadPdf: downloadPdf,
            },
          }}
          editing={invoiceEditing}
          statusConfirmation={{
            status: pendingStatusConfirmation,
            savingInvoiceId,
            formatCurrency,
            onOpenChange: (open) => {
              if (!open) dismissStatusConfirmation()
            },
            onConfirm: confirmStatusChange,
          }}
        />
      </div>
      <InvoiceCreationDialog creation={invoiceCreation} />
      <footer className="workspace-footer"><span>PulseFlow · Invoice operations</span><span>All data shown is sample data</span></footer>
      <Toaster position="bottom-right" />
    </div>
  )
}

export default App

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  Bell,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Download,
  Ellipsis,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Invoice, InvoiceStatus, PaymentTermsDays } from './invoiceTypes'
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
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Toaster } from '@/components/ui/sonner'
import './App.css'

type StatusKey = 'paid' | 'pending' | 'refunded' | 'due-soon' | 'overdue'
type DateRange = '7d' | '30d' | '90d' | 'all'
type InvoiceSortKey = 'customer' | 'plan' | 'date' | 'dueDate' | 'id' | 'amount' | 'status'
type InvoiceSort = { key: InvoiceSortKey; direction: 'asc' | 'desc' }
type Filters = {
  search: string
  statuses: StatusKey[]
  dateRange: DateRange
}
type PersistedInvoiceStatus = InvoiceStatus | {
  status: InvoiceStatus
  paidBy?: string
  paidAt?: string
  refundedBy?: string
  refundedAt?: string
}
type InvoiceComment = {
  id: string
  text: string
  author: string
  createdAt: string
}
type DemoInvoiceSnapshot = {
  version: 1
  invoices: Invoice[]
}
type EditableInvoiceDetails = Pick<Invoice, 'customer' | 'email' | 'initials' | 'plan' | 'date' | 'amount' | 'paymentTermsDays'>
type InvoiceEditDraft = Omit<EditableInvoiceDetails, 'amount' | 'paymentTermsDays'> & {
  amount: string
  id: string
  paymentTermsDays: PaymentTermsDays
}

const statusOptions: { key: StatusKey; label: string; status: InvoiceStatus | null; dot: string }[] = [
  { key: 'paid', label: 'Paid', status: 'Paid', dot: 'paid-dot' },
  { key: 'pending', label: 'Pending invoice', status: 'Pending invoice', dot: 'pending-dot' },
  { key: 'refunded', label: 'Refunded', status: 'Refunded', dot: 'refunded-dot' },
  { key: 'due-soon', label: 'Due soon', status: null, dot: 'due-soon-dot' },
  { key: 'overdue', label: 'Overdue', status: null, dot: 'overdue-dot' },
]

const dateRanges: { value: DateRange; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
]
const invoicePlanOptions = [
  'Annual platform plan',
  'Design services',
  'Enterprise annual',
  'Implementation services',
  'Pro monthly subscription',
  'Team monthly',
  'Wholesale custom order',
  'Wholesale order',
  'Wholesale stock order',
]
const paymentTermsOptions: { days: PaymentTermsDays; label: string }[] = [
  { days: 0, label: 'Due on receipt' },
  { days: 7, label: 'Net 7 days' },
  { days: 14, label: 'Net 14 days' },
  { days: 30, label: 'Net 30 days' },
]
const PAGE_SIZE_OPTIONS = [10, 25, 50] as const
type PageSize = (typeof PAGE_SIZE_OPTIONS)[number]
const DUE_SOON_DAYS = 7

function dateDaysAgo(days: number) {
  return dateDaysFromToday(-days)
}

function dateDaysFromToday(offsetDays: number) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + offsetDays)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function parseInvoiceDate(value: string) {
  return new Date(`${value}T12:00:00`)
}

function isPaymentTermsDays(value: unknown): value is PaymentTermsDays {
  return value === 0 || value === 7 || value === 14 || value === 30
}

function getInvoiceInitials(name: string) {
  const words = name.trim().split(/\s+/)
  return (words.length > 1
    ? `${words[0][0]}${words[words.length - 1][0]}`
    : words[0].slice(0, 2)).toUpperCase()
}

function isValidInvoiceDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function formatInvoiceDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(parseInvoiceDate(value))
}

function samplePaymentTime(invoiceDate: string) {
  const paidAt = parseInvoiceDate(invoiceDate)
  paidAt.setDate(paidAt.getDate() + 1)
  paidAt.setHours(14, 0, 0, 0)
  return paidAt.toISOString()
}

function sampleRefundTime(invoiceDate: string) {
  const refundedAt = parseInvoiceDate(invoiceDate)
  refundedAt.setDate(refundedAt.getDate() + 2)
  refundedAt.setHours(14, 0, 0, 0)
  return refundedAt.toISOString()
}

const MOCK_CURRENT_USER = 'Alex Morgan'

const DEMO_INVOICES_STORAGE_KEY = 'pulseflow.demo-invoices.v1'
const INVOICE_STATUS_STORAGE_KEY = 'pulseflow.invoice-statuses.v1'
const INVOICE_NOTES_STORAGE_KEY = 'pulseflow.invoice-notes.v1'
const INVOICE_COMMENTS_STORAGE_KEY = 'pulseflow.invoice-comments.v1'
const CREATED_INVOICES_STORAGE_KEY = 'pulseflow.created-invoices.v1'
const INVOICE_EDITS_STORAGE_KEY = 'pulseflow.invoice-edits.v1'

function isEditableInvoiceDetails(value: unknown): value is EditableInvoiceDetails {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const details = value as Record<string, unknown>
  return typeof details.customer === 'string' &&
    details.customer.trim().length > 0 &&
    typeof details.email === 'string' &&
    details.email.trim().length > 0 &&
    typeof details.initials === 'string' &&
    typeof details.plan === 'string' &&
    details.plan.trim().length > 0 &&
    isValidInvoiceDate(details.date) &&
    typeof details.amount === 'number' &&
    Number.isFinite(details.amount) &&
    details.amount > 0 &&
    isPaymentTermsDays(details.paymentTermsDays)
}

function isInvoiceEditsMap(value: unknown): value is Record<string, EditableInvoiceDetails> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([id, details]) => id.startsWith('INV-') && isEditableInvoiceDetails(details))
}

function loadInvoiceEdits(): Record<string, EditableInvoiceDetails> {
  try {
    const savedEdits = window.localStorage.getItem(INVOICE_EDITS_STORAGE_KEY)
    if (savedEdits === null) return {}
    const parsed: unknown = JSON.parse(savedEdits)
    if (!isInvoiceEditsMap(parsed)) {
      throw new Error('Stored invoice edit data is invalid.')
    }
    return parsed
  } catch (error) {
    toast.error(error instanceof Error
      ? `Could not restore saved invoice edits. ${error.message}`
      : 'Could not restore saved invoice edits.')
    return {}
  }
}

function persistInvoiceEdits(edits: Record<string, EditableInvoiceDetails>) {
  window.localStorage.setItem(INVOICE_EDITS_STORAGE_KEY, JSON.stringify(edits))
}

function isCreatedInvoice(value: unknown): value is Invoice {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const invoice = value as Record<string, unknown>
  return typeof invoice.customer === 'string' &&
    typeof invoice.email === 'string' &&
    typeof invoice.initials === 'string' &&
    typeof invoice.plan === 'string' &&
    typeof invoice.date === 'string' &&
    !Number.isNaN(Date.parse(`${invoice.date}T12:00:00`)) &&
    typeof invoice.id === 'string' &&
    invoice.id.startsWith('INV-') &&
    typeof invoice.amount === 'number' &&
    Number.isFinite(invoice.amount) &&
    invoice.amount > 0 &&
    isPaymentTermsDays(invoice.paymentTermsDays) &&
    invoice.status === 'Pending invoice' &&
    typeof invoice.color === 'string'
}

function loadCreatedInvoices(): Invoice[] {
  try {
    const savedInvoices = window.localStorage.getItem(CREATED_INVOICES_STORAGE_KEY)
    if (savedInvoices === null) return []
    const parsed: unknown = JSON.parse(savedInvoices)
    if (!Array.isArray(parsed) || !parsed.every(isCreatedInvoice)) {
      throw new Error('Stored created invoice data is invalid.')
    }
    return parsed
  } catch (error) {
    toast.error(error instanceof Error
      ? `Could not restore created invoices. ${error.message}`
      : 'Could not restore created invoices.')
    return []
  }
}

function persistCreatedInvoices(createdInvoices: Invoice[]) {
  window.localStorage.setItem(CREATED_INVOICES_STORAGE_KEY, JSON.stringify(createdInvoices))
}

function isInvoiceStatus(value: unknown): value is InvoiceStatus {
  return value === 'Paid' || value === 'Pending invoice' || value === 'Refunded'
}

function isPersistedInvoiceStatus(value: unknown): value is PersistedInvoiceStatus {
  if (isInvoiceStatus(value)) return true
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return isInvoiceStatus(record.status) &&
    (record.paidBy === undefined || typeof record.paidBy === 'string') &&
    (record.paidAt === undefined ||
      (typeof record.paidAt === 'string' && !Number.isNaN(Date.parse(record.paidAt)))) &&
    (record.refundedBy === undefined || typeof record.refundedBy === 'string') &&
    (record.refundedAt === undefined ||
      (typeof record.refundedAt === 'string' && !Number.isNaN(Date.parse(record.refundedAt))))
}

function isInvoiceStatusMap(value: unknown): value is Record<string, PersistedInvoiceStatus> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([id, status]) => id.startsWith('INV-') && isPersistedInvoiceStatus(status))
}

function isStoredDemoInvoice(value: unknown): value is Invoice {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const invoice = value as Record<string, unknown>
  const isOptionalDate = (date: unknown) =>
    date === undefined || (typeof date === 'string' && !Number.isNaN(Date.parse(date)))

  return typeof invoice.customer === 'string' &&
    typeof invoice.email === 'string' &&
    typeof invoice.initials === 'string' &&
    typeof invoice.plan === 'string' &&
    isValidInvoiceDate(invoice.date) &&
    typeof invoice.id === 'string' &&
    /^INV-\d{4}-\d+$/.test(invoice.id) &&
    typeof invoice.amount === 'number' &&
    Number.isFinite(invoice.amount) &&
    invoice.amount > 0 &&
    isPaymentTermsDays(invoice.paymentTermsDays) &&
    isInvoiceStatus(invoice.status) &&
    typeof invoice.color === 'string' &&
    (invoice.paidBy === undefined || typeof invoice.paidBy === 'string') &&
    isOptionalDate(invoice.paidAt) &&
    (invoice.refundedBy === undefined || typeof invoice.refundedBy === 'string') &&
    isOptionalDate(invoice.refundedAt)
}

function isDemoInvoiceSnapshot(value: unknown): value is DemoInvoiceSnapshot {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const snapshot = value as Record<string, unknown>
  return snapshot.version === 1 &&
    Array.isArray(snapshot.invoices) &&
    snapshot.invoices.length > 0 &&
    snapshot.invoices.every(isStoredDemoInvoice)
}

async function createDemoInvoiceSnapshot(): Promise<DemoInvoiceSnapshot> {
  const savedSnapshot = window.localStorage.getItem(DEMO_INVOICES_STORAGE_KEY)
  if (savedSnapshot !== null) {
    let parsed: unknown
    try {
      parsed = JSON.parse(savedSnapshot)
    } catch {
      throw new Error('Stored demo invoice data is not valid JSON.')
    }
    if (!isDemoInvoiceSnapshot(parsed)) {
      throw new Error('Stored demo invoice data is invalid.')
    }
    return parsed
  }

  const [{ faker }, { generateInvoices }] = await Promise.all([
    import('@faker-js/faker/locale/en_GB'),
    import('./data/generateInvoices'),
  ])
  const seed = window.crypto.getRandomValues(new Uint32Array(1))[0]
  const invoices = generateInvoices(faker, seed)
    .sort((left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id))
  const snapshot: DemoInvoiceSnapshot = { version: 1, invoices }
  window.localStorage.setItem(DEMO_INVOICES_STORAGE_KEY, JSON.stringify(snapshot))
  return snapshot
}

let demoInvoiceSnapshotPromise: Promise<DemoInvoiceSnapshot> | null = null

function loadDemoInvoiceSnapshot() {
  if (!demoInvoiceSnapshotPromise) {
    demoInvoiceSnapshotPromise = createDemoInvoiceSnapshot().catch((error: unknown) => {
      demoInvoiceSnapshotPromise = null
      throw error
    })
  }
  return demoInvoiceSnapshotPromise
}

async function loadInvoices() {
  const snapshot = await loadDemoInvoiceSnapshot()
  const createdInvoices = loadCreatedInvoices()
  const edits = loadInvoiceEdits()
  const records = [...snapshot.invoices, ...createdInvoices]
    .map((invoice) => ({ ...invoice, ...edits[invoice.id] }))
    .sort((left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id))
  try {
    const savedStatuses = window.localStorage.getItem(INVOICE_STATUS_STORAGE_KEY)
    if (savedStatuses === null) return records

    const parsed: unknown = JSON.parse(savedStatuses)
    if (!isInvoiceStatusMap(parsed)) throw new Error('Stored invoice status data is invalid.')

    return records.map((invoice): Invoice => {
      const savedStatus = parsed[invoice.id]
      if (!savedStatus) return invoice
      const status = isInvoiceStatus(savedStatus) ? savedStatus : savedStatus.status
      const savedMetadata = isInvoiceStatus(savedStatus) ? null : savedStatus
      if (status === 'Paid') {
        return {
          ...invoice,
          status,
          refundedBy: undefined,
          refundedAt: undefined,
          paidBy: savedMetadata?.paidBy ?? invoice.paidBy ?? MOCK_CURRENT_USER,
          paidAt: savedMetadata?.paidAt ?? invoice.paidAt ?? samplePaymentTime(invoice.date),
        }
      }
      if (status === 'Refunded') {
        return {
          ...invoice,
          status,
          paidBy: undefined,
          paidAt: undefined,
          refundedBy: savedMetadata?.refundedBy ?? invoice.refundedBy ?? MOCK_CURRENT_USER,
          refundedAt: savedMetadata?.refundedAt ?? invoice.refundedAt ?? sampleRefundTime(invoice.date),
        }
      }
      return {
        ...invoice,
        status,
        paidBy: undefined,
        paidAt: undefined,
        refundedBy: undefined,
        refundedAt: undefined,
      }
    })
  } catch (error) {
    toast.error(error instanceof Error
      ? `Could not restore saved invoice statuses. ${error.message}`
      : 'Could not restore saved invoice statuses.')
    return records
  }
}

function persistInvoiceStatuses(records: Invoice[]) {
  const statuses: Record<string, PersistedInvoiceStatus> = {}
  records.forEach((invoice) => {
    if (isInvoiceStatus(invoice.status)) {
      statuses[invoice.id] = {
        status: invoice.status,
        ...(invoice.paidBy ? { paidBy: invoice.paidBy } : {}),
        ...(invoice.paidAt ? { paidAt: invoice.paidAt } : {}),
        ...(invoice.refundedBy ? { refundedBy: invoice.refundedBy } : {}),
        ...(invoice.refundedAt ? { refundedAt: invoice.refundedAt } : {}),
      }
    }
  })
  window.localStorage.setItem(INVOICE_STATUS_STORAGE_KEY, JSON.stringify(statuses))
}

function isInvoiceComment(value: unknown): value is InvoiceComment {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const comment = value as Record<string, unknown>
  return typeof comment.id === 'string' &&
    typeof comment.text === 'string' &&
    comment.text.trim().length > 0 &&
    typeof comment.author === 'string' &&
    typeof comment.createdAt === 'string' &&
    !Number.isNaN(Date.parse(comment.createdAt))
}

function isInvoiceCommentsMap(value: unknown): value is Record<string, InvoiceComment[]> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([id, comments]) =>
      id.startsWith('INV-') && Array.isArray(comments) && comments.every(isInvoiceComment),
    )
}

function isLegacyInvoiceNotesMap(value: unknown): value is Record<string, string> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([id, note]) => id.startsWith('INV-') && typeof note === 'string')
}

function loadInvoiceComments(): Record<string, InvoiceComment[]> {
  try {
    const savedComments = window.localStorage.getItem(INVOICE_COMMENTS_STORAGE_KEY)
    if (savedComments !== null) {
      const parsed: unknown = JSON.parse(savedComments)
      if (!isInvoiceCommentsMap(parsed)) throw new Error('Stored invoice comment data is invalid.')
      return parsed
    }

    const savedNotes = window.localStorage.getItem(INVOICE_NOTES_STORAGE_KEY)
    if (savedNotes === null) return {}

    const parsed: unknown = JSON.parse(savedNotes)
    if (!isLegacyInvoiceNotesMap(parsed)) throw new Error('Stored invoice note data is invalid.')

    const migratedAt = new Date().toISOString()
    const comments: Record<string, InvoiceComment[]> = {}
    Object.entries(parsed).forEach(([invoiceId, text]) => {
      if (text.trim()) {
        comments[invoiceId] = [{
          id: `legacy-${invoiceId}`,
          text,
          author: MOCK_CURRENT_USER,
          createdAt: migratedAt,
        }]
      }
    })
    persistInvoiceComments(comments)
    return comments
  } catch (error) {
    toast.error(error instanceof Error
      ? `Could not restore saved invoice comments. ${error.message}`
      : 'Could not restore saved invoice comments.')
    return {}
  }
}

function persistInvoiceComments(comments: Record<string, InvoiceComment[]>) {
  window.localStorage.setItem(INVOICE_COMMENTS_STORAGE_KEY, JSON.stringify(comments))
}

function formatCommentTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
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

function readFiltersFromUrl(): Filters {
  const params = new URLSearchParams(window.location.search)
  const statuses = (params.get('status') ?? '')
    .split(',')
    .filter((key): key is StatusKey => statusOptions.some((option) => option.key === key))
  const range = params.get('range')

  return {
    search: params.get('search') ?? '',
    statuses: [...new Set(statuses)],
    dateRange: dateRanges.some((item) => item.value === range) ? range as DateRange : '30d',
  }
}

function writeFiltersToUrl(filters: Filters, replace = false) {
  const params = new URLSearchParams(window.location.search)
  params.delete('search')
  params.delete('status')
  params.delete('range')
  if (filters.search) params.set('search', filters.search)
  if (filters.statuses.length) params.set('status', filters.statuses.join(','))
  if (filters.dateRange !== '30d') params.set('range', filters.dateRange)

  const query = params.toString()
  const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url)
}

function getRangeStart(range: DateRange) {
  if (range === 'all') return null
  const days = Number(range.slice(0, -1))
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - days + 1)
  return start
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

function getDueDateIso(value: string, paymentTermsDays: PaymentTermsDays) {
  const date = parseInvoiceDate(value)
  date.setDate(date.getDate() + paymentTermsDays)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function isOverdueInvoice(invoice: Invoice) {
  return invoice.status === 'Pending invoice' &&
    getDueDateIso(invoice.date, invoice.paymentTermsDays) < dateDaysAgo(0)
}

function isDueSoonInvoice(invoice: Invoice) {
  if (invoice.status !== 'Pending invoice') return false
  const dueDate = getDueDateIso(invoice.date, invoice.paymentTermsDays)
  return dueDate >= dateDaysFromToday(0) && dueDate <= dateDaysFromToday(DUE_SOON_DAYS)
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
    const paymentTermsLabel = paymentTermsOptions.find((option) => option.days === paymentTermsDays)?.label ?? 'Net 14 days'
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
  const [filters, setFilters] = useState(readFiltersFromUrl)
  const [searchInput, setSearchInput] = useState(filters.search)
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
  const [invoiceComments, setInvoiceComments] = useState<Record<string, InvoiceComment[]>>(loadInvoiceComments)
  const [invoiceCommentDrafts, setInvoiceCommentDrafts] = useState<Record<string, string>>({})
  const [savingInvoiceId, setSavingInvoiceId] = useState<string | null>(null)
  const [savingInvoiceStatus, setSavingInvoiceStatus] = useState<'Paid' | 'Refunded' | null>(null)
  const [pendingStatusConfirmation, setPendingStatusConfirmation] = useState<'Paid' | 'Refunded' | null>(null)
  const [openInvoiceActionId, setOpenInvoiceActionId] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSize>(10)
  const [invoiceSort, setInvoiceSort] = useState<InvoiceSort>({ key: 'date', direction: 'desc' })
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

  useEffect(() => {
    let active = true
    loadInvoices()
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

  const updateFilters = useCallback((updates: Partial<Filters>, replace = false) => {
    const next = { ...filters, ...updates }
    setFilters(next)
    setCurrentPage(1)
    writeFiltersToUrl(next, replace)
  }, [filters])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput !== filters.search) updateFilters({ search: searchInput }, true)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [filters.search, searchInput, updateFilters])

  useEffect(() => {
    const handlePopState = () => {
      const next = readFiltersFromUrl()
      setFilters(next)
      setSearchInput(next.search)
      setCurrentPage(1)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const filteredInvoices = useMemo(() => {
    const rangeStart = getRangeStart(filters.dateRange)
    const query = filters.search.trim().toLowerCase()

    return invoiceData.filter((invoice) => {
      const invoiceDate = parseInvoiceDate(invoice.date)
      const matchesDate = !rangeStart || invoiceDate >= rangeStart
      const matchesStatus = !filters.statuses.length || filters.statuses.some((key) =>
        key === 'overdue'
          ? isOverdueInvoice(invoice)
          : key === 'due-soon'
            ? isDueSoonInvoice(invoice)
            : statusOptions.find((option) => option.key === key)?.status === invoice.status,
      )
      const matchesSearch = !query ||
        [invoice.customer, invoice.email, invoice.plan, invoice.id].some((value) => value.toLowerCase().includes(query))
      return matchesDate && matchesStatus && matchesSearch
    })
  }, [filters, invoiceData])
  const sortedInvoices = useMemo(() => {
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
        case 'status': {
          const leftStatus = isOverdueInvoice(left)
            ? 'Overdue'
            : isDueSoonInvoice(left)
              ? 'Due soon'
              : left.status
          const rightStatus = isOverdueInvoice(right)
            ? 'Overdue'
            : isDueSoonInvoice(right)
              ? 'Due soon'
              : right.status
          comparison = leftStatus.localeCompare(rightStatus)
          break
        }
      }

      if (comparison === 0) {
        return right.date.localeCompare(left.date) || right.id.localeCompare(left.id)
      }
      return invoiceSort.direction === 'asc' ? comparison : -comparison
    }

    return [...filteredInvoices].sort(compareInvoices)
  }, [filteredInvoices, invoiceSort])
  const totalPages = Math.ceil(filteredInvoices.length / pageSize)
  const displayedPage = totalPages ? Math.min(currentPage, totalPages) : 1
  const pageInvoices = sortedInvoices.slice(
    (displayedPage - 1) * pageSize,
    displayedPage * pageSize,
  )
  const firstInvoiceNumber = filteredInvoices.length ? (displayedPage - 1) * pageSize + 1 : 0
  const lastInvoiceNumber = Math.min(displayedPage * pageSize, filteredInvoices.length)

  const paidRevenue = filteredInvoices
    .filter((invoice) => invoice.status === 'Paid')
    .reduce((sum, invoice) => sum + invoice.amount, 0)
  const activeSubscriptions = filteredInvoices
    .filter((invoice) => invoice.status === 'Paid' && invoice.plan.toLowerCase().includes('subscription')).length
  const unpaidCount = filteredInvoices.filter((invoice) => invoice.status === 'Pending invoice').length
  const refundRate = filteredInvoices.length
    ? (filteredInvoices.filter((invoice) => invoice.status === 'Refunded').length / filteredInvoices.length) * 100
    : 0
  const chartData = getChartData(filteredInvoices, filters.dateRange)

  const toggleStatus = (key: StatusKey) => {
    const statuses = filters.statuses.includes(key)
      ? filters.statuses.filter((status) => status !== key)
      : [...filters.statuses, key]
    updateFilters({ statuses })
  }

  const toggleInvoiceSort = (key: InvoiceSortKey) => {
    setInvoiceSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }))
    setCurrentPage(1)
  }

  const changePageSize = (value: string) => {
    const nextPageSize = PAGE_SIZE_OPTIONS.find((size) => size === Number(value))
    if (nextPageSize === undefined) return
    setPageSize(nextPageSize)
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setSearchInput('')
    updateFilters({ search: '', statuses: [], dateRange: '30d' })
  }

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

  const goToPage = (page: number) => {
    const nextPage = Math.min(Math.max(page, 1), Math.max(totalPages, 1))
    setCurrentPage(nextPage)
    setSelectedInvoiceId(sortedInvoices[(nextPage - 1) * pageSize]?.id ?? null)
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

    const createdInvoices = [...loadCreatedInvoices(), invoice]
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
      setCurrentPage(1)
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
    const nextEdits = { ...loadInvoiceEdits(), [editDraft.id]: details }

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
          <section className="metric-grid" aria-label="Invoice overview">
            <MetricCard title="Total revenue" value={formatCurrency(paidRevenue)} note="collected in matching invoices" />
            <MetricCard title="Active subscriptions" value={String(activeSubscriptions)} note="in matching invoices" />
            <MetricCard title="Unpaid invoices" value={String(unpaidCount)} warning={unpaidCount ? 'Needs review' : undefined} note={unpaidCount ? undefined : 'no invoices awaiting payment'} />
            <MetricCard title="Refund rate" value={`${refundRate.toFixed(1)}%`} note="of matching invoices" neutral />
          </section>

          <section className="workspace-card chart-card">
            <div className="section-heading">
              <div><h1>Revenue trend</h1><p>{filters.dateRange === 'all' ? 'Monthly revenue across all matching invoices' : 'Daily revenue from invoices matching your filters'}</p></div>
              <div className="chart-period"><span className="legend-dot" /> Revenue</div>
            </div>
            <div className="chart-summary">{formatCurrency(paidRevenue)} <span>total collected</span></div>
            <div className="revenue-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6756d8" stopOpacity={0.19} />
                      <stop offset="95%" stopColor="#6756d8" stopOpacity={0.015} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#eceef3" strokeDasharray="3 4" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8a90a0', fontSize: 10 }} interval="preserveStartEnd" dy={9} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8a90a0', fontSize: 10 }} tickFormatter={(value: number) => value === 0 ? '£0' : `£${(value / 1000).toFixed(value % 1000 ? 1 : 0)}k`} width={42} />
                  <Tooltip
                    formatter={(value) => [`£${Number(value).toLocaleString('en-GB')}`, 'Revenue']}
                    contentStyle={{ border: '1px solid #e8eaf0', borderRadius: 9, boxShadow: '0 8px 24px #18213a12', fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="amount" stroke="#6756d8" strokeWidth={2} fill="url(#revenueGradient)" activeDot={{ r: 4, fill: '#6756d8', strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="workspace-card transactions-card">
            <div className="transactions-heading">
              <div><h2>Recent transactions <span className="count-badge">{filteredInvoices.length}</span></h2><p>Keep track of your latest invoices and payments.</p></div>
              <div className="transactions-heading-actions">
                <Button type="button" size="sm" className="create-invoice-button" onClick={() => setCreateDialogOpen(true)}>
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
                    <SortableHeader label="Customer" sortKey="customer" sort={invoiceSort} onSort={toggleInvoiceSort} />
                    <SortableHeader label="Plan / order" sortKey="plan" sort={invoiceSort} onSort={toggleInvoiceSort} />
                    <SortableHeader label="Issue date" sortKey="date" sort={invoiceSort} onSort={toggleInvoiceSort} />
                    <SortableHeader label="Due date" sortKey="dueDate" sort={invoiceSort} onSort={toggleInvoiceSort} />
                    <SortableHeader label="Invoice ID" sortKey="id" sort={invoiceSort} onSort={toggleInvoiceSort} />
                    <SortableHeader label="Amount" sortKey="amount" sort={invoiceSort} onSort={toggleInvoiceSort} className="align-right" />
                    <SortableHeader label="Status" sortKey="status" sort={invoiceSort} onSort={toggleInvoiceSort} />
                    <th><span className="visually-hidden">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.length ? pageInvoices.map((invoice) => (
                    <tr
                      key={invoice.id}
                      className={detailInvoice?.id === invoice.id ? 'selected-row' : undefined}
                      aria-selected={detailInvoice?.id === invoice.id}
                      onClick={() => setSelectedInvoiceId(invoice.id)}
                    >
                      <td>
                        <button
                          type="button"
                          className="customer-select"
                          aria-label={`View invoice ${invoice.id} for ${invoice.customer}`}
                          aria-pressed={detailInvoice?.id === invoice.id}
                          onClick={(event) => {
                            event.stopPropagation()
                            setSelectedInvoiceId(invoice.id)
                          }}
                        >
                          <span className={`customer-initials ${invoice.color}`}>{invoice.initials}</span>
                          <strong>{invoice.customer}</strong>
                        </button>
                      </td>
                      <td className="plan-cell">{invoice.plan}</td>
                      <td className="date-cell">{formatInvoiceDate(invoice.date)}</td>
                      <td className="date-cell">{getDueDate(invoice.date, invoice.paymentTermsDays)}</td>
                      <td className="id-cell">#{invoice.id}</td>
                      <td className="amount-cell">{formatCurrency(invoice.amount)}</td>
                      <td>
                        <div className="status-badges">
                          <StatusBadge status={invoice.status} />
                          {isDueSoonInvoice(invoice) && <StatusBadge status="Due soon" />}
                          {isOverdueInvoice(invoice) && <StatusBadge status="Overdue" />}
                        </div>
                      </td>
                      <td>
                        <div
                          className="invoice-row-actions"
                          onClick={(event) => event.stopPropagation()}
                          onBlur={(event) => {
                            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                              setOpenInvoiceActionId(null)
                            }
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              setOpenInvoiceActionId(null)
                              event.currentTarget.querySelector<HTMLButtonElement>('.row-action')?.focus()
                            }
                          }}
                        >
                          <button
                            type="button"
                            className="row-action"
                            aria-label={`More actions for ${invoice.id}`}
                            aria-expanded={openInvoiceActionId === invoice.id}
                            aria-controls={`invoice-row-menu-${invoice.id}`}
                            onClick={() => setOpenInvoiceActionId((current) => current === invoice.id ? null : invoice.id)}
                          >
                            <Ellipsis size={17} />
                          </button>
                          {openInvoiceActionId === invoice.id && (
                            <div
                              className="invoice-row-menu"
                              id={`invoice-row-menu-${invoice.id}`}
                              role="group"
                              aria-label={`Actions for invoice ${invoice.id}`}
                            >
                              <button
                                type="button"
                                className="invoice-row-menu-item"
                                onClick={() => {
                                  setOpenInvoiceActionId(null)
                                  setSelectedInvoiceId(invoice.id)
                                }}
                              >
                                View invoice
                              </button>
                              <button
                                type="button"
                                className="invoice-row-menu-item"
                                onClick={() => {
                                  setOpenInvoiceActionId(null)
                                  openDuplicateInvoiceDraft(invoice)
                                }}
                              >
                                Duplicate as draft
                              </button>
                              {invoice.status === 'Pending invoice' && (
                                <>
                                  <button
                                    type="button"
                                    className="invoice-row-menu-item"
                                    onClick={() => {
                                      setOpenInvoiceActionId(null)
                                      openInvoiceReminderEmail(invoice)
                                    }}
                                  >
                                    Send reminder
                                  </button>
                                  <button
                                    type="button"
                                    className="invoice-row-menu-item"
                                    disabled={savingInvoiceId !== null}
                                    onClick={() => {
                                      setOpenInvoiceActionId(null)
                                      setSelectedInvoiceId(invoice.id)
                                      setPendingStatusConfirmation('Paid')
                                    }}
                                  >
                                    Mark as paid
                                  </button>
                                </>
                              )}
                              {invoice.status === 'Paid' && (
                                <button
                                  type="button"
                                  className="invoice-row-menu-item"
                                  disabled={savingInvoiceId !== null}
                                  onClick={() => {
                                    setOpenInvoiceActionId(null)
                                    setSelectedInvoiceId(invoice.id)
                                    setPendingStatusConfirmation('Refunded')
                                  }}
                                >
                                  Mark as refunded
                                </button>
                              )}
                              <button
                                type="button"
                                className="invoice-row-menu-item"
                                onClick={() => {
                                  setOpenInvoiceActionId(null)
                                  downloadInvoicePdf(invoice)
                                }}
                              >
                                Download PDF
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )) : <tr><td className="empty-table" colSpan={8}>No invoices match these filters. <button type="button" onClick={resetFilters}>Clear filters</button></td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-pagination">
              <span>Showing <strong>{firstInvoiceNumber}–{lastInvoiceNumber}</strong> of <strong>{filteredInvoices.length}</strong> invoices</span>
              <div className="pagination-controls">
                <label className="page-size-control">
                  <span>Rows</span>
                  <select aria-label="Rows per page" value={pageSize} onChange={(event) => changePageSize(event.target.value)}>
                    {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
                <div className="pagination-buttons">
                  <button
                    type="button"
                    aria-label="Previous page"
                    onClick={() => goToPage(displayedPage - 1)}
                    disabled={displayedPage <= 1}
                  >‹</button>
                  <span>{totalPages ? `${displayedPage} of ${totalPages}` : '0 of 0'}</span>
                  <button
                    type="button"
                    aria-label="Next page"
                    onClick={() => goToPage(displayedPage + 1)}
                    disabled={!totalPages || displayedPage >= totalPages}
                  >›</button>
                </div>
              </div>
            </div>
          </section>
        </main>

        <aside className="workspace-card invoice-detail">
          {detailInvoice ? <>
          <div className="detail-heading">
            <div><h2>Invoice details</h2><span>#{detailInvoice.id}</span></div>
            <button type="button" aria-label="Close invoice details" onClick={() => setSelectedInvoiceId(null)}><X size={17} /></button>
          </div>
          <div className="detail-content">
            <div className="detail-section">
              <span className="detail-label">Customer</span>
              <strong>{detailInvoice.customer}</strong>
              <span className="detail-email">{detailInvoice.email}</span>
            </div>
            <div className="detail-section">
              <span className="detail-label">Status</span>
              <div className="status-summary">
                <div className="status-indicators">
                  <StatusBadge status={detailInvoice.status} />
                  {isDueSoonInvoice(detailInvoice) && <StatusBadge status="Due soon" />}
                  {isOverdueInvoice(detailInvoice) && <StatusBadge status="Overdue" />}
                </div>
                {detailInvoice.status === 'Paid' && detailInvoice.paidBy && detailInvoice.paidAt && (
                  <div className="status-activity">
                    <div>
                      <span>Marked paid by {detailInvoice.paidBy}</span>
                      <time dateTime={detailInvoice.paidAt}>{formatCommentTimestamp(detailInvoice.paidAt)}</time>
                    </div>
                  </div>
                )}
                {detailInvoice.status === 'Refunded' && detailInvoice.refundedBy && detailInvoice.refundedAt && (
                  <div className="status-activity">
                    <div>
                      <span>Marked refunded by {detailInvoice.refundedBy}</span>
                      <time dateTime={detailInvoice.refundedAt}>{formatCommentTimestamp(detailInvoice.refundedAt)}</time>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="detail-section detail-dates">
              <span className="detail-label">Details</span>
              <div><span>Issued</span><strong>{formatInvoiceDate(detailInvoice.date)}</strong></div>
              <div><span>Due</span><strong>{getDueDate(detailInvoice.date, detailInvoice.paymentTermsDays)}</strong></div>
            </div>
            <div className="line-item"><span>{detailInvoice.plan}</span><strong>{formatCurrency(detailInvoice.amount)}</strong></div>
            <div className="totals">
              <div><span>Subtotal</span><span>{formatCurrency(detailInvoice.amount)}</span></div>
              <div className="grand-total"><strong>Total</strong><strong>{formatCurrency(detailInvoice.amount)}</strong></div>
            </div>
            <section className="internal-notes" aria-labelledby={`invoice-notes-heading-${detailInvoice.id}`}>
              <h3 id={`invoice-notes-heading-${detailInvoice.id}`}>Internal notes</h3>
              <label className="visually-hidden" htmlFor={`invoice-note-${detailInvoice.id}`}>Add an internal note</label>
              <textarea
                id={`invoice-note-${detailInvoice.id}`}
                value={commentDraft}
                onChange={(event) => setInvoiceCommentDrafts((drafts) => ({ ...drafts, [detailInvoice.id]: event.target.value }))}
                placeholder="Add a note for your team..."
                rows={4}
              />
              <div className="internal-note-composer-footer">
                <span>Only visible to your team</span>
                <button type="button" onClick={addInvoiceComment} disabled={!commentDraft.trim()}>Add note</button>
              </div>
              {invoiceCommentsForDetail.length ? (
                <ul className="internal-note-list">
                  {invoiceCommentsForDetail.map((comment) => (
                    <li key={comment.id} className="internal-note-comment">
                      <div className="internal-note-comment-header">
                        <strong>{comment.author}</strong>
                        <time dateTime={comment.createdAt}>{formatCommentTimestamp(comment.createdAt)}</time>
                        <button
                          type="button"
                          aria-label={`Delete note by ${comment.author}: ${comment.text.slice(0, 40)}`}
                          onClick={() => deleteInvoiceComment(comment.id)}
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
          <Dialog
            open={pendingStatusConfirmation !== null}
            onOpenChange={(open) => {
              if (!open) setPendingStatusConfirmation(null)
            }}
          >
          <div className="detail-actions">
            {detailInvoice.status === 'Pending invoice' && (
              <div className="detail-action-row">
                <button type="button" className="edit-invoice-button" onClick={() => startEditingInvoice(detailInvoice)}>
                  <Pencil size={14} /> Edit invoice
                </button>
                <button type="button" className="reminder-button" onClick={() => openInvoiceReminderEmail(detailInvoice)}>
                  <Bell size={14} /> Send reminder
                </button>
              </div>
            )}
            {(detailInvoice.status === 'Pending invoice' ||
              (savingInvoiceId === detailInvoice.id && savingInvoiceStatus === 'Paid')) && (
              <button
                type="button"
                className="mark-paid-button status-transition-button"
                onClick={() => setPendingStatusConfirmation('Paid')}
                disabled={savingInvoiceId !== null}
                aria-busy={savingInvoiceId === detailInvoice.id && savingInvoiceStatus === 'Paid'}
              >
                {savingInvoiceId === detailInvoice.id && savingInvoiceStatus === 'Paid'
                  ? <><LoaderCircle size={15} className="loading-icon" /> Saving...</>
                  : <><CheckCircle2 size={15} /> Mark as paid</>}
              </button>
            )}
            {(detailInvoice.status === 'Paid' ||
              (savingInvoiceId === detailInvoice.id && detailInvoice.status === 'Refunded')) && (
              <button
                type="button"
                className="mark-refunded-button status-transition-button"
                onClick={() => setPendingStatusConfirmation('Refunded')}
                disabled={savingInvoiceId !== null}
                aria-busy={savingInvoiceId === detailInvoice.id && savingInvoiceStatus === 'Refunded'}
              >
                {savingInvoiceId === detailInvoice.id && savingInvoiceStatus === 'Refunded'
                  ? <><LoaderCircle size={15} className="loading-icon" /> Saving...</>
                  : <><RotateCcw size={15} /> Mark as refunded</>}
              </button>
            )}
            <button type="button" className="download-button" onClick={() => downloadInvoicePdf(detailInvoice)}>
              <Download size={14} /> Download PDF
            </button>
          </div>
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
                  <label>
                    <span>Customer/company</span>
                    <input required value={editDraft.customer} onChange={(event) => setEditDraft({ ...editDraft, customer: event.target.value })} />
                  </label>
                  <label>
                    <span>Billing email</span>
                    <input required type="email" value={editDraft.email} onChange={(event) => setEditDraft({ ...editDraft, email: event.target.value })} />
                  </label>
                  <label>
                    <span>Plan/order</span>
                    <select required value={editDraft.plan} onChange={(event) => setEditDraft({ ...editDraft, plan: event.target.value })}>
                      {invoicePlanOptions.map((plan) => <option key={plan} value={plan}>{plan}</option>)}
                    </select>
                  </label>
                  <div className="create-invoice-form-row">
                    <label>
                      <span>Amount</span>
                      <input required type="number" min="0.01" step="0.01" value={editDraft.amount} onChange={(event) => setEditDraft({ ...editDraft, amount: event.target.value })} />
                    </label>
                    <label>
                      <span>Issue date</span>
                      <input required type="date" value={editDraft.date} onChange={(event) => setEditDraft({ ...editDraft, date: event.target.value })} />
                    </label>
                  </div>
                  <label>
                    <span>Payment terms</span>
                    <select
                      required
                      value={editDraft.paymentTermsDays}
                      onChange={(event) => {
                        const days = Number(event.target.value)
                        if (isPaymentTermsDays(days)) setEditDraft({ ...editDraft, paymentTermsDays: days })
                      }}
                    >
                      {paymentTermsOptions.map((option) => <option key={option.days} value={option.days}>{option.label}</option>)}
                    </select>
                  </label>
                  <DialogFooter>
                    <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
                    <Button type="submit" className="create-invoice-button dialog-action-button">Save changes</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            )}
          </Dialog>
          </> : <div className="detail-empty">{filteredInvoices.length ? 'Select an invoice to view its details.' : 'No invoice matches the current filters.'}</div>}
        </aside>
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
            <label>
              <span>Customer/company</span>
              <input required value={createCustomer} onChange={(event) => setCreateCustomer(event.target.value)} placeholder="Acme Studio" />
            </label>
            <label>
              <span>Billing email</span>
              <input required type="email" value={createEmail} onChange={(event) => setCreateEmail(event.target.value)} placeholder="billing@acme.com" />
            </label>
            <label>
              <span>Plan/order</span>
              <select required value={createPlan} onChange={(event) => setCreatePlan(event.target.value)}>
                <option value="" disabled>Choose a plan or order</option>
                {invoicePlanOptions.map((plan) => <option key={plan} value={plan}>{plan}</option>)}
              </select>
            </label>
            <div className="create-invoice-form-row">
              <label>
                <span>Amount</span>
                <input required type="number" min="0.01" step="0.01" value={createAmount} onChange={(event) => setCreateAmount(event.target.value)} placeholder="0.00" />
              </label>
              <label>
                <span>Issue date</span>
                <input required type="date" value={createDate} onChange={(event) => setCreateDate(event.target.value)} />
              </label>
            </div>
            <label>
              <span>Payment terms</span>
              <select
                required
                value={createPaymentTermsDays}
                onChange={(event) => {
                  const days = Number(event.target.value)
                  if (isPaymentTermsDays(days)) setCreatePaymentTermsDays(days)
                }}
              >
                {paymentTermsOptions.map((option) => <option key={option.days} value={option.days}>{option.label}</option>)}
              </select>
            </label>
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

function MetricCard({ title, value, note, warning, neutral }: { title: string; value: string; note?: string; warning?: string; neutral?: boolean }) {
  return (
    <article className="metric-card">
      <div className="metric-label">{title}<CircleHelp size={13} /></div>
      <strong className="metric-value">{value}</strong>
      {warning
        ? <span className="metric-warning"><i />{warning}</span>
        : <div className={`metric-trend${neutral ? ' neutral' : ''}`}><small>{note}</small></div>}
    </article>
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
    <th
      className={className}
      aria-sort={active ? sort.direction === 'asc' ? 'ascending' : 'descending' : undefined}
    >
      <button
        type="button"
        className="sort-header"
        aria-label={`Sort by ${label}${active ? `, currently ${sort.direction}` : ''}`}
        onClick={() => onSort(sortKey)}
      >
        {label}
        <span aria-hidden="true">
          {active
            ? sort.direction === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
            : <ArrowUpDown size={12} />}
        </span>
      </button>
    </th>
  )
}

function StatusBadge({ status }: { status: string }) {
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

export default App

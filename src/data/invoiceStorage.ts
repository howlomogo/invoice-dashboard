import type { Invoice, InvoiceComment, InvoiceStatus, PaymentTermsDays } from '../invoices/invoiceTypes'
import { parseInvoiceDate } from '../invoices/invoiceDateUtils'

type PersistedInvoiceStatus = InvoiceStatus | {
  status: InvoiceStatus
  paidBy?: string
  paidAt?: string
  refundedBy?: string
  refundedAt?: string
}

type DemoInvoiceSnapshot = {
  version: 1
  invoices: Invoice[]
}

export type EditableInvoiceDetails = Pick<Invoice, 'customer' | 'email' | 'initials' | 'plan' | 'date' | 'amount' | 'paymentTermsDays'>
export type StorageErrorHandler = (message: string) => void

const DEMO_INVOICES_STORAGE_KEY = 'pulseflow.demo-invoices.v1'
const INVOICE_STATUS_STORAGE_KEY = 'pulseflow.invoice-statuses.v1'
const INVOICE_NOTES_STORAGE_KEY = 'pulseflow.invoice-notes.v1'
const INVOICE_COMMENTS_STORAGE_KEY = 'pulseflow.invoice-comments.v1'
const CREATED_INVOICES_STORAGE_KEY = 'pulseflow.created-invoices.v1'
const INVOICE_EDITS_STORAGE_KEY = 'pulseflow.invoice-edits.v1'

function isPaymentTermsDays(value: unknown): value is PaymentTermsDays {
  return value === 0 || value === 7 || value === 14 || value === 30
}

export function isValidInvoiceDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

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

function reportRestoreError(onError: StorageErrorHandler, prefix: string, error: unknown) {
  onError(error instanceof Error ? `${prefix} ${error.message}` : prefix)
}

export function loadInvoiceEdits(onError: StorageErrorHandler): Record<string, EditableInvoiceDetails> {
  try {
    const savedEdits = window.localStorage.getItem(INVOICE_EDITS_STORAGE_KEY)
    if (savedEdits === null) return {}
    const parsed: unknown = JSON.parse(savedEdits)
    if (!isInvoiceEditsMap(parsed)) {
      throw new Error('Stored invoice edit data is invalid.')
    }
    return parsed
  } catch (error) {
    reportRestoreError(onError, 'Could not restore saved invoice edits.', error)
    return {}
  }
}

export function persistInvoiceEdits(edits: Record<string, EditableInvoiceDetails>) {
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

export function loadCreatedInvoices(onError: StorageErrorHandler): Invoice[] {
  try {
    const savedInvoices = window.localStorage.getItem(CREATED_INVOICES_STORAGE_KEY)
    if (savedInvoices === null) return []
    const parsed: unknown = JSON.parse(savedInvoices)
    if (!Array.isArray(parsed) || !parsed.every(isCreatedInvoice)) {
      throw new Error('Stored created invoice data is invalid.')
    }
    return parsed
  } catch (error) {
    reportRestoreError(onError, 'Could not restore created invoices.', error)
    return []
  }
}

export function persistCreatedInvoices(createdInvoices: Invoice[]) {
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
    import('./generateInvoices'),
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

export async function loadInvoices(currentUser: string, onError: StorageErrorHandler) {
  const snapshot = await loadDemoInvoiceSnapshot()
  const createdInvoices = loadCreatedInvoices(onError)
  const edits = loadInvoiceEdits(onError)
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
          paidBy: savedMetadata?.paidBy ?? invoice.paidBy ?? currentUser,
          paidAt: savedMetadata?.paidAt ?? invoice.paidAt ?? samplePaymentTime(invoice.date),
        }
      }
      if (status === 'Refunded') {
        return {
          ...invoice,
          status,
          paidBy: undefined,
          paidAt: undefined,
          refundedBy: savedMetadata?.refundedBy ?? invoice.refundedBy ?? currentUser,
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
    reportRestoreError(onError, 'Could not restore saved invoice statuses.', error)
    return records
  }
}

export function persistInvoiceStatuses(records: Invoice[]) {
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

export function loadInvoiceComments(
  currentUser: string,
  onError: StorageErrorHandler,
): Record<string, InvoiceComment[]> {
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
          author: currentUser,
          createdAt: migratedAt,
        }]
      }
    })
    persistInvoiceComments(comments)
    return comments
  } catch (error) {
    reportRestoreError(onError, 'Could not restore saved invoice comments.', error)
    return {}
  }
}

export function persistInvoiceComments(comments: Record<string, InvoiceComment[]>) {
  window.localStorage.setItem(INVOICE_COMMENTS_STORAGE_KEY, JSON.stringify(comments))
}

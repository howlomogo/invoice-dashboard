import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { faker } from '@faker-js/faker'
import type { Invoice, InvoiceStatus } from '../src/invoiceTypes.js'

const INVOICE_COUNT = 241
const FIRST_INVOICE_NUMBER = 90
const GENERATOR_SEED = 20261229
const MONTH_COUNT = 12
const MOCK_AUTHORS = ['Alex Morgan', 'Jamie Chen', 'Taylor Brooks', 'Casey Nguyen', 'Riley Thompson']
const SAMPLE_PLANS = [
  'Pro monthly subscription',
  'Enterprise annual',
  'Wholesale custom order',
  'Design services',
  'Implementation services',
  'Team monthly',
  'Annual platform plan',
]
const SAMPLE_COLORS = ['peach', 'green', 'blue', 'pink', 'violet']
const INVOICE_STATUSES: { weight: number; value: InvoiceStatus }[] = [
  { weight: 6, value: 'Paid' },
  { weight: 3, value: 'Pending invoice' },
  { weight: 1, value: 'Refunded' },
]
const MONTHLY_INVOICE_WEIGHTS = Array.from({ length: MONTH_COUNT }, (_, index) => ({
  weight: 0.7 + (0.6 * index) / (MONTH_COUNT - 1),
  value: index,
}))

function getInitials(name: string) {
  const words = name.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/)
  return words.length > 1
    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
    : words[0].slice(0, 2).toUpperCase()
}

function getPaidAt(invoiceDate: string) {
  const paidAt = new Date(`${invoiceDate}T14:00:00.000Z`)
  paidAt.setUTCDate(paidAt.getUTCDate() + 1)
  return paidAt.toISOString()
}

function getRefundedAt(invoiceDate: string) {
  const refundedAt = new Date(`${invoiceDate}T14:00:00.000Z`)
  refundedAt.setUTCDate(refundedAt.getUTCDate() + 2)
  return refundedAt.toISOString()
}

function generateInvoices(): Invoice[] {
  faker.seed(GENERATOR_SEED)
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const firstMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - MONTH_COUNT + 1, 1, 12))
  const latestDate = new Date(today)
  latestDate.setUTCDate(latestDate.getUTCDate() - 1)
  latestDate.setUTCHours(23, 59, 59, 999)

  return Array.from({ length: INVOICE_COUNT }, (_, index) => {
    const customer = faker.company.name()
    const monthIndex = faker.helpers.weightedArrayElement(MONTHLY_INVOICE_WEIGHTS)
    const monthStart = new Date(Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + monthIndex, 1, 12))
    const nextMonth = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1, 12))
    const monthEnd = monthIndex === MONTH_COUNT - 1 ? latestDate : new Date(nextMonth.getTime() - 1)
    const date = faker.date.between({ from: monthStart, to: monthEnd }).toISOString().slice(0, 10)
    const status = faker.helpers.weightedArrayElement(INVOICE_STATUSES)
    const invoiceNumber = FIRST_INVOICE_NUMBER + index
    const amountGrowth = 0.8 + (0.4 * monthIndex) / (MONTH_COUNT - 1)

    return {
      customer,
      email: `billing@${faker.internet.domainName()}`,
      initials: getInitials(customer),
      plan: faker.helpers.arrayElement(SAMPLE_PLANS),
      date,
      id: `INV-2026-${String(invoiceNumber).padStart(3, '0')}`,
      amount: Math.max(49, Math.round(faker.number.int({ min: 49, max: 5200 }) * amountGrowth)),
      status,
      color: faker.helpers.arrayElement(SAMPLE_COLORS),
      ...(status === 'Paid' ? {
        paidBy: faker.helpers.arrayElement(MOCK_AUTHORS),
        paidAt: getPaidAt(date),
      } : {}),
      ...(status === 'Refunded' ? {
        refundedBy: faker.helpers.arrayElement(MOCK_AUTHORS),
        refundedAt: getRefundedAt(date),
      } : {}),
    }
  })
}

const outputPath = fileURLToPath(new URL('../src/data/generatedInvoices.ts', import.meta.url))
const generatedFile = `import type { Invoice } from '../invoiceTypes'\n\nexport const generatedInvoices: Invoice[] = ${JSON.stringify(generateInvoices(), null, 2)}\n`

mkdirSync(dirname(outputPath), { recursive: true })
writeFileSync(outputPath, generatedFile)
console.log(`Generated ${INVOICE_COUNT} invoices in ${outputPath}`)

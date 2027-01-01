import { MetricCard } from './MetricCard'
import type { MetricCardProps } from './MetricCard'
import { RevenueTrendChart } from './RevenueTrendChart'
import type { RevenuePoint } from './RevenueTrendChart'
import './RevenueOverview.css'

type RevenueOverviewProps = {
  paidRevenue: number
  activeSubscriptions: number
  unpaidCount: number
  refundRate: number
  chartData: RevenuePoint[]
  chartSubtitle: string
  formatCurrency: (value: number) => string
}

export function RevenueOverview({
  paidRevenue,
  activeSubscriptions,
  unpaidCount,
  refundRate,
  chartData,
  chartSubtitle,
  formatCurrency,
}: RevenueOverviewProps) {
  const metrics: MetricCardProps[] = [
    {
      title: 'Total revenue',
      value: formatCurrency(paidRevenue),
      note: 'collected in matching invoices',
      help: 'The sum of invoice amounts with a Paid status within the current search, status, and date filters.',
    },
    {
      title: 'Active subscriptions',
      value: String(activeSubscriptions),
      note: 'in matching invoices',
      help: 'The number of matching paid invoices whose plan is a recurring monthly or annual subscription.',
    },
    {
      title: 'Unpaid invoices',
      value: String(unpaidCount),
      warning: unpaidCount ? 'Needs review' : undefined,
      note: unpaidCount ? undefined : 'no invoices awaiting payment',
      help: 'The number of matching invoices with a Pending invoice status. Overdue and due-soon filtering is applied in addition to the selected date range.',
    },
    {
      title: 'Refund rate',
      value: `${refundRate.toFixed(1)}%`,
      note: 'of matching invoices',
      neutral: true,
      help: 'The percentage of matching invoices with a Refunded status, calculated from the full set of matching invoices.',
    },
  ]

  return (
    <>
      <section className="metric-grid" aria-label="Invoice overview">
        {metrics.map((metric) => <MetricCard key={metric.title} {...metric} />)}
      </section>
      <RevenueTrendChart
        chartData={chartData}
        chartSubtitle={chartSubtitle}
        paidRevenue={paidRevenue}
        formatCurrency={formatCurrency}
      />
    </>
  )
}

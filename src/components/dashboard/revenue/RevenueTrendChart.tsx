import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import './RevenueTrendChart.css'

export type RevenuePoint = {
  day: string
  amount: number
}

type RevenueTrendChartProps = {
  chartData: RevenuePoint[]
  chartSubtitle: string
  paidRevenue: number
  formatCurrency: (value: number) => string
}

export function RevenueTrendChart({
  chartData,
  chartSubtitle,
  paidRevenue,
  formatCurrency,
}: RevenueTrendChartProps) {
  return (
    <section className="workspace-card chart-card">
      <div className="section-heading">
        <div><h1>Revenue trend</h1><p>{chartSubtitle}</p></div>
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
  )
}

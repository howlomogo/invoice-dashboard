import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Download,
  Ellipsis,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import './App.css'

const revenueData = [
  { day: 'Nov 30', amount: 520 },
  { day: 'Dec 1', amount: 740 },
  { day: 'Dec 2', amount: 880 },
  { day: 'Dec 3', amount: 680 },
  { day: 'Dec 4', amount: 690 },
  { day: 'Dec 5', amount: 1120 },
  { day: 'Dec 6', amount: 720 },
  { day: 'Dec 7', amount: 760 },
  { day: 'Dec 8', amount: 910 },
  { day: 'Dec 9', amount: 1280 },
  { day: 'Dec 10', amount: 1610 },
  { day: 'Dec 11', amount: 1320 },
  { day: 'Dec 12', amount: 1040 },
  { day: 'Dec 13', amount: 1480 },
  { day: 'Dec 14', amount: 1370 },
  { day: 'Dec 15', amount: 1860 },
  { day: 'Dec 16', amount: 1510 },
  { day: 'Dec 17', amount: 1190 },
  { day: 'Dec 18', amount: 1420 },
  { day: 'Dec 19', amount: 1210 },
  { day: 'Dec 20', amount: 1490 },
  { day: 'Dec 21', amount: 2240 },
  { day: 'Dec 22', amount: 1700 },
  { day: 'Dec 23', amount: 1910 },
  { day: 'Dec 24', amount: 2020 },
  { day: 'Dec 25', amount: 1640 },
  { day: 'Dec 26', amount: 1780 },
  { day: 'Dec 27', amount: 2380 },
]

const invoices = [
  { customer: 'Acme Design Studio', initials: 'AC', plan: 'Wholesale custom order', date: 'Dec 27, 2026', id: 'INV-2026-089', amount: '£1,200.00', status: 'Pending invoice', color: 'violet' },
  { customer: 'Sarah Jenkins', initials: 'SJ', plan: 'Pro monthly subscription', date: 'Dec 26, 2026', id: 'INV-2026-088', amount: '£49.00', status: 'Paid', color: 'peach' },
  { customer: 'Nova Ventures', initials: 'NV', plan: 'Enterprise annual', date: 'Dec 24, 2026', id: 'INV-2026-087', amount: '£3,600.00', status: 'Paid', color: 'blue' },
  { customer: 'David Kim', initials: 'DK', plan: 'Team monthly', date: 'Dec 23, 2026', id: 'INV-2026-086', amount: '£120.00', status: 'Refunded', color: 'green' },
  { customer: 'Bloom Digital', initials: 'BD', plan: 'Wholesale order', date: 'Dec 21, 2026', id: 'INV-2026-085', amount: '£850.00', status: 'Paid', color: 'pink' },
]

function App() {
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
          <span className="user-name">Alex Morgan</span>
        </div>
      </header>

      <div className="filter-bar">
        <label className="search-control">
          <span>Search customers, companies, invoice IDs...</span>
          <div className="search-input-wrap"><Search size={15} /><input aria-label="Search customers, companies, invoice IDs" placeholder="Search invoices" /><X size={14} className="search-clear" /></div>
        </label>
        <div className="date-control">
          <span>Date range</span>
          <div className="control-select"><CalendarDays size={15} /><span>Last 30 days</span><ChevronDown size={14} /></div>
        </div>
        <div className="status-control">
          <span>Status</span>
          <div className="status-options">
            <span className="filter-chip">All</span>
            <span className="filter-chip"><i className="mini-dot paid-dot" />Paid</span>
            <span className="filter-chip selected"><i className="mini-dot pending-dot" />Pending invoice</span>
            <span className="filter-chip"><i className="mini-dot refunded-dot" />Refunded</span>
          </div>
        </div>
        <div className="filter-actions">
          <button type="button" className="small-button">Reset filters</button>
          <button type="button" className="small-button export-button"><Download size={14} /> Export CSV</button>
        </div>
      </div>

      <div className="dashboard-layout">
        <main className="dashboard-main">
          <section className="metric-grid" aria-label="Invoice overview">
            <MetricCard title="Total revenue" value="£42,500" trend="+14.2%" note="vs last month" />
            <MetricCard title="Active subscriptions" value="312" trend="+4.8%" note="vs last month" />
            <MetricCard title="Unpaid invoices" value="14" warning="Needs review" />
            <MetricCard title="Refund rate" value="1.2%" trend="-0.3%" note="vs last month" neutral />
          </section>

          <section className="workspace-card chart-card">
            <div className="section-heading">
              <div><h1>Revenue trend</h1><p>Revenue collected over the last 30 days</p></div>
              <div className="chart-period"><span className="legend-dot" /> Revenue</div>
            </div>
            <div className="chart-summary">£42,500 <span>total collected</span></div>
            <div className="revenue-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6756d8" stopOpacity={0.19} />
                      <stop offset="95%" stopColor="#6756d8" stopOpacity={0.015} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#eceef3" strokeDasharray="3 4" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8a90a0', fontSize: 10 }} interval={2} dy={9} />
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
              <div><h2>Recent transactions <span className="count-badge">24</span></h2><p>Keep track of your latest invoices and payments.</p></div>
              <button type="button" className="view-all-button">View all <span>→</span></button>
            </div>
            <div className="table-overflow">
              <table className="transactions-table">
                <thead><tr><th>Customer</th><th>Plan / order</th><th>Date</th><th>Invoice ID</th><th className="align-right">Amount</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td><div className="table-customer"><span className={`customer-initials ${invoice.color}`}>{invoice.initials}</span><strong>{invoice.customer}</strong></div></td>
                      <td className="plan-cell">{invoice.plan}</td>
                      <td className="date-cell">{invoice.date}</td>
                      <td className="id-cell">#{invoice.id}</td>
                      <td className="amount-cell">{invoice.amount}</td>
                      <td><StatusBadge status={invoice.status} /></td>
                      <td><button type="button" className="row-action" aria-label={`More actions for ${invoice.id}`}><Ellipsis size={17} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-pagination"><span>Showing <strong>1–5</strong> of <strong>24</strong> invoices</span><div><button type="button" aria-label="Previous page">‹</button><span>1 of 5</span><button type="button" aria-label="Next page">›</button></div></div>
          </section>
        </main>

        <aside className="workspace-card invoice-detail">
          <div className="detail-heading">
            <div><h2>Invoice details</h2><span>#INV-2026-089</span></div>
            <button type="button" aria-label="Close invoice details"><X size={17} /></button>
          </div>
          <div className="detail-content">
            <div className="detail-section">
              <span className="detail-label">Customer</span>
              <strong>Acme Design Studio</strong>
              <span className="detail-email">billing@acmedesign.co</span>
            </div>
            <div className="detail-section">
              <span className="detail-label">Status</span>
              <StatusBadge status="Pending invoice" />
            </div>
            <div className="detail-section detail-dates">
              <span className="detail-label">Details</span>
              <div><span>Issued</span><strong>Dec 27, 2026</strong></div>
              <div><span>Due</span><strong>Jan 10, 2027</strong></div>
            </div>
            <div className="line-item"><span>Bespoke wholesale order · 1× custom setup</span><strong>£1,200.00</strong></div>
            <div className="totals">
              <div><span>Subtotal</span><span>£1,200.00</span></div>
              <div><span>Taxes</span><span>£0.00</span></div>
              <div className="grand-total"><strong>Total</strong><strong>£1,200.00</strong></div>
            </div>
          </div>
          <div className="detail-actions">
            <button type="button" className="mark-paid-button"><CheckCircle2 size={15} /> Mark as paid</button>
            <div><button type="button" className="reminder-button"><Bell size={14} /> Send reminder</button><button type="button" className="download-button"><Download size={14} /> Download PDF</button></div>
          </div>
        </aside>
      </div>
      <footer className="workspace-footer"><span>PulseFlow · Invoice operations</span><span>All data shown is sample data</span></footer>
    </div>
  )
}

function MetricCard({ title, value, trend, note, warning, neutral }: { title: string; value: string; trend?: string; note?: string; warning?: string; neutral?: boolean }) {
  return (
    <article className="metric-card">
      <div className="metric-label">{title}<CircleHelp size={13} /></div>
      <strong className="metric-value">{value}</strong>
      {warning
        ? <span className="metric-warning"><i />{warning}</span>
        : <div className={`metric-trend${neutral ? ' neutral' : ''}`}><span>{neutral ? '↘' : '↗'} {trend}</span><small>{note}</small></div>}
    </article>
  )
}

function StatusBadge({ status }: { status: string }) {
  const className = status === 'Paid' ? 'paid' : status === 'Refunded' ? 'refunded' : 'pending'
  return <span className={`status-badge ${className}`}><i />{status}</span>
}

export default App

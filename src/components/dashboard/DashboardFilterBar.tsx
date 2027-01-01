import { CalendarDays, ChevronDown, Download, Search, X } from 'lucide-react'
import { dateRanges, statusOptions } from '@/hooks/useInvoiceFilters'
import type { DateRange, Filters, StatusKey } from '@/hooks/useInvoiceFilters'
import './DashboardFilterBar.css'

type DashboardFilterBarProps = {
  filters: Filters
  searchInput: string
  onSearchChange: (value: string) => void
  onDateRangeChange: (value: DateRange) => void
  onToggleStatus: (value: StatusKey) => void
  onClearStatuses: () => void
  onResetFilters: () => void
  onExport: () => void
}

export function DashboardFilterBar({
  filters,
  searchInput,
  onSearchChange,
  onDateRangeChange,
  onToggleStatus,
  onClearStatuses,
  onResetFilters,
  onExport,
}: DashboardFilterBarProps) {
  return (
    <div className="filter-bar">
      <label className="search-control">
        <span>Search customers, companies, invoice IDs...</span>
        <div className="search-input-wrap">
          <Search size={15} />
          <input
            aria-label="Search customers, companies, invoice IDs"
            placeholder="Search invoices"
            value={searchInput}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          {searchInput && (
            <button type="button" className="search-clear" aria-label="Clear search" onClick={() => onSearchChange('')}>
              <X size={14} />
            </button>
          )}
        </div>
      </label>
      <div className="date-control">
        <span>Date range</span>
        <label className="control-select">
          <CalendarDays size={15} />
          <select
            aria-label="Date range"
            value={filters.dateRange}
            onChange={(event) => onDateRangeChange(event.target.value as DateRange)}
          >
            {dateRanges.map((range) => <option key={range.value} value={range.value}>{range.label}</option>)}
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <div className="status-control">
        <span>Status</span>
        <div className="status-options">
          <button
            type="button"
            className={`filter-chip${filters.statuses.length === 0 ? ' selected' : ''}`}
            aria-pressed={filters.statuses.length === 0}
            onClick={onClearStatuses}
          >
            All
          </button>
          {statusOptions.map((option) => (
            <button
              type="button"
              key={option.key}
              className={`filter-chip${filters.statuses.includes(option.key) ? ' selected' : ''}`}
              aria-pressed={filters.statuses.includes(option.key)}
              onClick={() => onToggleStatus(option.key)}
            >
              <i className={`mini-dot ${option.dot}`} />{option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="filter-actions">
        <button type="button" className="small-button" onClick={onResetFilters}>Reset filters</button>
        <button type="button" className="small-button export-button" onClick={onExport}><Download size={14} /> Export CSV</button>
      </div>
    </div>
  )
}

import { CircleHelp } from 'lucide-react'
import './MetricCard.css'

export type MetricCardProps = {
  title: string
  value: string
  note?: string
  warning?: string
  neutral?: boolean
  help: string
}

export function MetricCard({ title, value, note, warning, neutral, help }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-label">
        {title}
        <span className="metric-help-wrap" tabIndex={0} role="img" aria-label={`About ${title}: ${help}`} data-tooltip={help}>
          <CircleHelp size={13} />
        </span>
      </div>
      <strong className="metric-value">{value}</strong>
      {warning
        ? <span className="metric-warning"><i />{warning}</span>
        : <div className={`metric-trend${neutral ? ' neutral' : ''}`}><small>{note}</small></div>}
    </article>
  )
}

import { Bell, CircleHelp, Sparkles } from 'lucide-react'

type DashboardHeaderProps = {
  userName: string
  userInitials: string
}

export function DashboardHeader({ userName, userInitials }: DashboardHeaderProps) {
  return (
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
        <div className="user-avatar">{userInitials}</div>
        <span className="user-name">{userName}</span>
      </div>
    </header>
  )
}

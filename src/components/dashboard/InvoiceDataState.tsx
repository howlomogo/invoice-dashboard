import type { ReactNode } from 'react'
import { Toaster } from '@/components/ui/sonner'

type InvoiceDataStateProps = {
  children: ReactNode
}

function InvoiceDataState({ children }: InvoiceDataStateProps) {
  return (
    <div className="dashboard-shell">
      {children}
      <Toaster position="bottom-right" />
    </div>
  )
}

export function InvoiceLoadingState() {
  return (
    <InvoiceDataState>
      <main aria-busy="true" aria-live="polite">Preparing demo invoices...</main>
    </InvoiceDataState>
  )
}

export function InvoiceLoadErrorState({ error }: { error: string }) {
  return (
    <InvoiceDataState>
      <main role="alert">
        <p>Could not load demo invoices. {error}</p>
        <button type="button" onClick={() => window.location.reload()}>Reload page</button>
      </main>
    </InvoiceDataState>
  )
}

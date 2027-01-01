import type { ComponentProps } from 'react'
import type { InvoiceStatus } from '@/invoices/invoiceTypes'
import type { useInvoiceEditing } from '@/hooks/useInvoiceEditing'
import { InvoiceDetailPanel } from './InvoiceDetailPanel'
import { InvoiceStatusConfirmationDialog } from './InvoiceStatusConfirmationDialog'
import { InvoiceEditingDialog } from './InvoiceManagementDialogs'

type StatusTransition = Extract<InvoiceStatus, 'Paid' | 'Refunded'>

type InvoiceDetailWorkspaceProps = {
  panel: ComponentProps<typeof InvoiceDetailPanel>
  editing: ReturnType<typeof useInvoiceEditing>
  statusConfirmation: {
    status: StatusTransition | null
    savingInvoiceId: string | null
    formatCurrency: (value: number) => string
    onOpenChange: (open: boolean) => void
    onConfirm: (status: StatusTransition) => void
  }
}

export function InvoiceDetailWorkspace({
  panel,
  editing,
  statusConfirmation,
}: InvoiceDetailWorkspaceProps) {
  return (
    <>
      <InvoiceDetailPanel {...panel} />
      {panel.invoice && (
        <>
          <InvoiceStatusConfirmationDialog
            invoice={panel.invoice}
            status={statusConfirmation.status}
            savingInvoiceId={statusConfirmation.savingInvoiceId}
            formatCurrency={statusConfirmation.formatCurrency}
            onOpenChange={statusConfirmation.onOpenChange}
            onConfirm={statusConfirmation.onConfirm}
          />
          <InvoiceEditingDialog editing={editing} />
        </>
      )}
    </>
  )
}

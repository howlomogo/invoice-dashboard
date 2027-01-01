import type { Invoice, InvoiceStatus } from '@/invoices/invoiceTypes'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type StatusTransition = Extract<InvoiceStatus, 'Paid' | 'Refunded'>

type InvoiceStatusConfirmationDialogProps = {
  invoice: Invoice
  status: StatusTransition | null
  savingInvoiceId: string | null
  formatCurrency: (value: number) => string
  onOpenChange: (open: boolean) => void
  onConfirm: (status: StatusTransition) => void
}

export function InvoiceStatusConfirmationDialog({
  invoice,
  status,
  savingInvoiceId,
  formatCurrency,
  onOpenChange,
  onConfirm,
}: InvoiceStatusConfirmationDialogProps) {
  const isPayment = status === 'Paid'

  return (
    <Dialog open={status !== null} onOpenChange={onOpenChange}>
      <DialogContent className="invoice-status-dialog">
        <DialogHeader>
          <DialogTitle>{isPayment ? 'Confirm payment' : 'Confirm refund'}</DialogTitle>
          <DialogDescription>
            {isPayment
              ? `Mark invoice ${invoice.id} (${formatCurrency(invoice.amount)}) as paid? This updates dashboard totals but does not process a payment.`
              : `Mark invoice ${invoice.id} (${formatCurrency(invoice.amount)}) as refunded? This updates dashboard totals but does not issue a real refund.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
          <Button
            variant={status === 'Refunded' ? 'destructive' : 'default'}
            className={`dialog-action-button ${isPayment ? 'confirm-paid-button' : 'confirm-refund-button'}`}
            disabled={savingInvoiceId !== null}
            onClick={() => {
              if (status) onConfirm(status)
            }}
          >
            {isPayment ? 'Confirm as paid' : 'Confirm refund'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

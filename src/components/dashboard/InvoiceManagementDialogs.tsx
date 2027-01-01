import type { useInvoiceCreation } from '../../hooks/useInvoiceCreation'
import type { useInvoiceEditing } from '../../hooks/useInvoiceEditing'
import { InvoiceFormFields } from './InvoiceFormFields'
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

type InvoiceCreationControls = ReturnType<typeof useInvoiceCreation>
type InvoiceEditingControls = ReturnType<typeof useInvoiceEditing>

export function InvoiceCreationDialog({ creation }: { creation: InvoiceCreationControls }) {
  return (
    <Dialog
      open={creation.dialogOpen}
      onOpenChange={creation.onDialogOpenChange}
    >
      <DialogContent className="create-invoice-dialog">
        <DialogHeader>
          <DialogTitle>{creation.duplicateSourceInvoiceId ? 'Duplicate invoice as draft' : 'Create invoice'}</DialogTitle>
          <DialogDescription>
            {creation.duplicateSourceInvoiceId
              ? 'Review the copied details. Saving creates a new pending invoice dated today.'
              : 'Add an invoice without processing a payment or generating a PDF.'}
          </DialogDescription>
        </DialogHeader>
        <form className="create-invoice-form" onSubmit={creation.submit}>
          <InvoiceFormFields
            values={creation.values}
            onChange={creation.onChange}
            showPlanPlaceholder
            customerPlaceholder="Acme Studio"
            emailPlaceholder="billing@acme.com"
            amountPlaceholder="0.00"
          />
          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
            <Button type="submit" className="create-invoice-button dialog-action-button">
              {creation.duplicateSourceInvoiceId ? 'Create duplicate' : 'Create invoice'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function InvoiceEditingDialog({ editing }: { editing: InvoiceEditingControls }) {
  return (
    <Dialog
      open={editing.draft !== null}
      onOpenChange={(open) => {
        if (!open) editing.close()
      }}
    >
      {editing.draft && (
        <DialogContent className="edit-invoice-dialog">
          <DialogHeader>
            <DialogTitle>Edit invoice</DialogTitle>
            <DialogDescription>Only pending invoices can be edited. Changes are saved on this device.</DialogDescription>
          </DialogHeader>
          <form className="create-invoice-form" onSubmit={editing.save}>
            <InvoiceFormFields
              values={editing.draft}
              onChange={editing.onChange}
            />
            <DialogFooter>
              <DialogClose render={<Button variant="outline" className="dialog-action-button" />}>Cancel</DialogClose>
              <Button type="submit" className="create-invoice-button dialog-action-button">Save changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      )}
    </Dialog>
  )
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Ellipsis } from 'lucide-react'
import { createPortal } from 'react-dom'
import type { Invoice } from '@/invoices/invoiceTypes'
import './InvoiceRowActions.css'

type InvoiceRowActionsProps = {
  invoice: Invoice
  isOpen: boolean
  isSaving: boolean
  onToggle: () => void
  onClose: () => void
  onSelectInvoice: (invoiceId: string) => void
  onDuplicateInvoice: (invoice: Invoice) => void
  onSendReminder: (invoice: Invoice) => void
  onDownloadPdf: (invoice: Invoice) => void
  onChangeStatus: (invoice: Invoice, status: 'Paid' | 'Refunded') => void
}

export function InvoiceRowActions({
  invoice,
  isOpen,
  isSaving,
  onToggle,
  onClose,
  onSelectInvoice,
  onDuplicateInvoice,
  onSendReminder,
  onDownloadPdf,
  onChangeStatus,
}: InvoiceRowActionsProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const focusMenuOnOpenRef = useRef(false)
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    if (!isOpen) return

    const positionMenu = () => {
      const trigger = triggerRef.current
      const menu = menuRef.current
      if (!trigger || !menu) return

      const triggerRect = trigger.getBoundingClientRect()
      const menuRect = menu.getBoundingClientRect()
      const left = Math.max(8, Math.min(triggerRect.right - menuRect.width, window.innerWidth - menuRect.width - 8))
      const openAbove = triggerRect.bottom + menuRect.height + 4 > window.innerHeight - 8
      const top = openAbove
        ? Math.max(8, triggerRect.top - menuRect.height - 4)
        : Math.min(triggerRect.bottom + 4, window.innerHeight - menuRect.height - 8)
      setMenuPosition({ top, left })
      if (focusMenuOnOpenRef.current) {
        menu.querySelector<HTMLButtonElement>('button')?.focus()
        focusMenuOnOpenRef.current = false
      }
    }

    positionMenu()
    window.addEventListener('resize', positionMenu)
    window.addEventListener('scroll', positionMenu, true)
    return () => {
      window.removeEventListener('resize', positionMenu)
      window.removeEventListener('scroll', positionMenu, true)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      if (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return
      onClose()
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [isOpen, onClose])

  return (
    <div
      className="invoice-row-actions"
      onClick={(event) => event.stopPropagation()}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget
        if (nextTarget instanceof Node &&
          (event.currentTarget.contains(nextTarget) || menuRef.current?.contains(nextTarget))) return
        onClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onClose()
          triggerRef.current?.focus()
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="row-action"
        aria-label={`More actions for ${invoice.id}`}
        aria-expanded={isOpen}
        aria-controls={`invoice-row-menu-${invoice.id}`}
        onClick={(event) => {
          focusMenuOnOpenRef.current = event.detail === 0
          onToggle()
        }}
      >
        <Ellipsis size={17} />
      </button>
      {isOpen && createPortal(
        <div
          ref={menuRef}
          className="invoice-row-menu"
          id={`invoice-row-menu-${invoice.id}`}
          role="group"
          aria-label={`Actions for invoice ${invoice.id}`}
          style={{
            top: menuPosition?.top ?? 0,
            left: menuPosition?.left ?? 0,
            visibility: menuPosition ? 'visible' : 'hidden',
          }}
          onBlur={(event) => {
            const nextTarget = event.relatedTarget
            if (nextTarget instanceof Node &&
              (event.currentTarget.contains(nextTarget) || triggerRef.current?.contains(nextTarget))) return
            onClose()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              onClose()
              triggerRef.current?.focus()
            }
          }}
        >
          <button type="button" className="invoice-row-menu-item" onClick={() => { onClose(); onSelectInvoice(invoice.id) }}>View invoice</button>
          <button type="button" className="invoice-row-menu-item" onClick={() => { onClose(); onDuplicateInvoice(invoice) }}>Duplicate as draft</button>
          {invoice.status === 'Pending invoice' && (
            <>
              <button type="button" className="invoice-row-menu-item" onClick={() => { onClose(); onSendReminder(invoice) }}>Send reminder</button>
              <button type="button" className="invoice-row-menu-item" disabled={isSaving} onClick={() => { onClose(); onChangeStatus(invoice, 'Paid') }}>Mark as paid</button>
            </>
          )}
          {invoice.status === 'Paid' && (
            <button type="button" className="invoice-row-menu-item" disabled={isSaving} onClick={() => { onClose(); onChangeStatus(invoice, 'Refunded') }}>Mark as refunded</button>
          )}
          <button type="button" className="invoice-row-menu-item" onClick={() => { onClose(); onDownloadPdf(invoice) }}>Download PDF</button>
        </div>,
        document.body,
      )}
    </div>
  )
}

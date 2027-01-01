import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import type { InvoiceComment } from '@/invoices/invoiceTypes'
import { loadInvoiceComments, persistInvoiceComments } from '@/data/invoiceStorage'

export function useInvoiceComments(invoiceId: string | null, currentUser: string) {
  const [commentsByInvoice, setCommentsByInvoice] = useState<Record<string, InvoiceComment[]>>(
    () => loadInvoiceComments(currentUser, (message) => toast.error(message)),
  )
  const [draftsByInvoice, setDraftsByInvoice] = useState<Record<string, string>>({})
  const commentDraft = invoiceId ? draftsByInvoice[invoiceId] ?? '' : ''
  const comments = invoiceId ? commentsByInvoice[invoiceId] ?? [] : []

  const setCommentDraft = useCallback((value: string) => {
    if (!invoiceId) return
    setDraftsByInvoice((drafts) => ({ ...drafts, [invoiceId]: value }))
  }, [invoiceId])

  const addComment = useCallback(() => {
    if (!invoiceId || !commentDraft.trim()) return

    const comment: InvoiceComment = {
      id: window.crypto.randomUUID(),
      text: commentDraft.trim(),
      author: currentUser,
      createdAt: new Date().toISOString(),
    }
    const nextComments = {
      ...commentsByInvoice,
      [invoiceId]: [comment, ...(commentsByInvoice[invoiceId] ?? [])],
    }

    try {
      persistInvoiceComments(nextComments)
      setCommentsByInvoice(nextComments)
      setDraftsByInvoice((drafts) => ({ ...drafts, [invoiceId]: '' }))
      toast.success('Internal note added.')
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not add the internal note. ${error.message}`
        : 'Could not add the internal note.')
    }
  }, [commentDraft, commentsByInvoice, currentUser, invoiceId])

  const deleteComment = useCallback((commentId: string) => {
    if (!invoiceId) return

    const remainingComments = (commentsByInvoice[invoiceId] ?? []).filter((comment) => comment.id !== commentId)
    const nextComments = { ...commentsByInvoice }
    if (remainingComments.length) nextComments[invoiceId] = remainingComments
    else delete nextComments[invoiceId]

    try {
      persistInvoiceComments(nextComments)
      setCommentsByInvoice(nextComments)
      toast.success('Internal note deleted.')
    } catch (error) {
      toast.error(error instanceof Error
        ? `Could not delete the internal note. ${error.message}`
        : 'Could not delete the internal note.')
    }
  }, [commentsByInvoice, invoiceId])

  return {
    comments,
    commentDraft,
    setCommentDraft,
    addComment,
    deleteComment,
  }
}

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useInvoiceComments } from './useInvoiceComments'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('useInvoiceComments', () => {
  it('trims and persists a new internal note, then clears its draft', () => {
    vi.spyOn(window.crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000001')
    const { result } = renderHook(() => useInvoiceComments('INV-2026-001', 'Alex Morgan'))

    act(() => result.current.setCommentDraft('   '))
    act(() => result.current.addComment())
    expect(result.current.comments).toEqual([])

    act(() => result.current.setCommentDraft('  Please confirm the delivery date.  '))
    act(() => result.current.addComment())

    expect(result.current.comments).toHaveLength(1)
    expect(result.current.comments[0]).toMatchObject({
      id: '00000000-0000-4000-8000-000000000001',
      text: 'Please confirm the delivery date.',
      author: 'Alex Morgan',
    })
    expect(Number.isNaN(Date.parse(result.current.comments[0].createdAt))).toBe(false)
    expect(result.current.commentDraft).toBe('')
    expect(JSON.parse(window.localStorage.getItem('pulseflow.invoice-comments.v1') ?? '{}'))
      .toMatchObject({
        'INV-2026-001': [{
          id: '00000000-0000-4000-8000-000000000001',
          text: 'Please confirm the delivery date.',
          author: 'Alex Morgan',
        }],
      })
  })

  it('removes a deleted note from state and persisted storage', () => {
    const comment = {
      id: 'comment-1',
      text: 'Please confirm the delivery date.',
      author: 'Alex Morgan',
      createdAt: '2026-12-01T10:00:00.000Z',
    }
    window.localStorage.setItem(
      'pulseflow.invoice-comments.v1',
      JSON.stringify({ 'INV-2026-001': [comment] }),
    )
    const { result } = renderHook(() => useInvoiceComments('INV-2026-001', 'Alex Morgan'))

    act(() => result.current.deleteComment('comment-1'))

    expect(result.current.comments).toEqual([])
    expect(JSON.parse(window.localStorage.getItem('pulseflow.invoice-comments.v1') ?? '{}'))
      .toEqual({})
  })
})

import { useRef } from 'react'
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'

export function useHorizontalTableScroll() {
  const tableDragRef = useRef<{ pointerId: number; startX: number; scrollLeft: number; dragging: boolean } | null>(null)
  const suppressTableClickRef = useRef(false)

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    suppressTableClickRef.current = false
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, [role="button"]')) return

    tableDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      scrollLeft: event.currentTarget.scrollLeft,
      dragging: false,
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = tableDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const delta = event.clientX - drag.startX
    if (!drag.dragging && Math.abs(delta) < 4) return

    if (!drag.dragging) {
      drag.dragging = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.classList.add('is-dragging')
    }

    event.preventDefault()
    event.currentTarget.scrollLeft = drag.scrollLeft - delta
  }

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = tableDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    if (drag.dragging) {
      suppressTableClickRef.current = true
      event.currentTarget.classList.remove('is-dragging')
    }
    tableDragRef.current = null
  }

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressTableClickRef.current) return
    suppressTableClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerEnd,
    handleClickCapture,
  }
}

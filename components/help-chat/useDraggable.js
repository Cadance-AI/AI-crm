import { useCallback, useEffect, useRef, useState } from 'react'

// A press that moves less than this is a click, not a drag.
const DRAG_THRESHOLD = 5

/**
 * Pointer dragging for the help bubble and window. Works with mouse, touch and pen.
 *
 * `getOrigin()` gives the element's current top-left; `onMove` gets where it should be,
 * and `onEnd` the last such point. The caller decides how to clamp and store it.
 * Spread `handlers` on the element to grab. `wasDragged()` is true for the click that
 * browsers fire when a drag ends, so it can be ignored.
 */
export function useDraggable({ getOrigin, onMove, onEnd, disabled = false }) {
  const [dragging, setDragging] = useState(false)
  const callbacks = useRef({})
  callbacks.current = { getOrigin, onMove, onEnd }
  const draggedRef = useRef(false)
  const stopRef = useRef(null)

  useEffect(() => () => stopRef.current?.(), [])

  const onPointerDown = useCallback(
    (event) => {
      draggedRef.current = false
      if (disabled || event.button !== 0) return
      // Buttons inside a drag handle stay buttons. The handle itself may be one.
      const control = event.target.closest('button, a, input, textarea')
      if (control && control !== event.currentTarget) return

      const start = { x: event.clientX, y: event.clientY }
      const origin = callbacks.current.getOrigin()
      const { pointerId } = event
      let last = null

      const move = (e) => {
        if (e.pointerId !== pointerId) return
        const dx = e.clientX - start.x
        const dy = e.clientY - start.y
        if (!last && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
        if (!last) {
          draggedRef.current = true
          setDragging(true)
        }
        last = { left: origin.left + dx, top: origin.top + dy }
        callbacks.current.onMove(last)
      }
      const stop = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
        stopRef.current = null
      }
      const end = (e) => {
        if (e.pointerId !== pointerId) return
        stop()
        setDragging(false)
        if (last) callbacks.current.onEnd(last)
      }
      // On window, so the drag goes on when the pointer outruns the element.
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
      stopRef.current = stop
    },
    [disabled],
  )

  return { dragging, handlers: { onPointerDown }, wasDragged: () => draggedRef.current }
}

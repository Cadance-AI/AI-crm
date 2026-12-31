// Where the help bubble and window sit. Kept apart from the component so the edge cases
// (small windows, a position saved on a bigger monitor) can be tested as plain numbers.

export const BUBBLE = 56
const MARGIN = 20
const EDGE = 8
const GAP = 14
const PHONE = 640
// The sidebar (w-[136px], always shown from Tailwind's lg up) is above the bubble, which
// would vanish underneath it.
const SIDEBAR = 136
const SIDEBAR_FROM = 1024
// Clears the Inbox message box and its Send button.
const RAISED_BOTTOM = 176

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))

export const isPhone = (viewport) => viewport.width < PHONE
const leftEdge = (viewport) => (viewport.width >= SIDEBAR_FROM ? SIDEBAR : 0)

/**
 * Bottom right unless moved. A moved bubble keeps its side and its height from the
 * bottom, so it stays at the edge when the browser is resized.
 * @param {{ side: 'left'|'right', bottom: number }|null} moved
 */
export function bubbleRect(viewport, moved, raised) {
  const margin = isPhone(viewport) ? 16 : MARGIN
  const bottom = clamp(moved ? moved.bottom : raised ? RAISED_BOTTOM : margin, EDGE, viewport.height - BUBBLE - EDGE)
  return {
    left: moved?.side === 'left' ? leftEdge(viewport) + margin : viewport.width - BUBBLE - margin,
    top: viewport.height - bottom - BUBBLE,
  }
}

export const clampBubble = (viewport, { left, top }) => ({
  left: clamp(left, leftEdge(viewport) + EDGE, viewport.width - BUBBLE - EDGE),
  top: clamp(top, EDGE, viewport.height - BUBBLE - EDGE),
})

/** Where a dropped bubble settles: the nearer side, at the height it was dropped. */
export function snapBubble(viewport, point) {
  const { left, top } = clampBubble(viewport, point)
  return {
    side: left + BUBBLE / 2 < viewport.width / 2 ? 'left' : 'right',
    bottom: Math.round(viewport.height - top - BUBBLE),
  }
}

/**
 * Full screen on phones. Otherwise beside the bubble, or where it was dragged to, and
 * always fully on screen.
 */
export function windowRect(viewport, { moved, expanded, bubble }) {
  // The visible part, so the on-screen keyboard doesn't cover the message box.
  if (isPhone(viewport)) {
    return { left: 0, top: viewport.visibleTop ?? 0, width: viewport.width, height: viewport.visibleHeight ?? viewport.height }
  }

  const width = Math.min(expanded ? 760 : 400, viewport.width - 2 * EDGE)
  const height = Math.min(expanded ? 900 : 660, viewport.height - (expanded ? 2 * MARGIN : 2 * EDGE))
  const wanted =
    moved && !expanded
      ? moved
      : {
          left: bubble.left + BUBBLE / 2 < viewport.width / 2 ? bubble.left : bubble.left + BUBBLE - width,
          // Above the bubble when there is room, or over it when there isn't.
          top: bubble.top - GAP - height >= EDGE ? bubble.top - GAP - height : viewport.height - MARGIN - height,
        }
  return {
    left: clamp(wanted.left, EDGE, viewport.width - width - EDGE),
    top: clamp(wanted.top, EDGE, viewport.height - height - EDGE),
    width,
    height,
  }
}

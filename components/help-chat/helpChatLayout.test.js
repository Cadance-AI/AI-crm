import { describe, expect, it } from 'vitest'
import { BUBBLE, bubbleRect, snapBubble, windowRect } from './helpChatLayout'

const desktop = { width: 1366, height: 820 }
const inside = (r, v) => r.left >= 0 && r.top >= 0 && r.left + r.width <= v.width && r.top + r.height <= v.height

describe('help chat layout', () => {
  it('starts at the bottom right, higher in the Inbox', () => {
    expect(bubbleRect(desktop, null, false)).toEqual({ left: 1290, top: 744 })
    expect(bubbleRect(desktop, null, true).top).toBeLessThan(744 - 100)
  })

  it('snaps to the nearer side and never leaves the screen', () => {
    expect(snapBubble(desktop, { left: 200, top: 300 })).toEqual({ side: 'left', bottom: 820 - 300 - BUBBLE })
    expect(snapBubble(desktop, { left: 5000, top: 5000 })).toEqual({ side: 'right', bottom: 8 })
  })

  it('stops beside the sidebar on the left, which only wide screens show', () => {
    expect(bubbleRect(desktop, { side: 'left', bottom: 20 }).left).toBe(156)
    expect(bubbleRect({ width: 900, height: 700 }, { side: 'left', bottom: 20 }).left).toBe(20)
  })

  it('keeps a place saved on a bigger monitor on screen', () => {
    const small = { width: 900, height: 500 }
    expect(bubbleRect(small, { side: 'right', bottom: 1200 }, false).top).toBeGreaterThanOrEqual(0)
    expect(inside(windowRect(small, { moved: { left: 2000, top: 1500 }, expanded: false, bubble: bubbleRect(small, null) }), small)).toBe(true)
  })

  it('opens the window above the bubble, on its side, fully visible at any size', () => {
    const bubble = bubbleRect(desktop, null, false)
    const right = windowRect(desktop, { bubble })
    expect(right.left + right.width).toBe(bubble.left + BUBBLE)
    expect(right.top + right.height).toBeLessThanOrEqual(bubble.top)
    expect(windowRect(desktop, { bubble: bubbleRect(desktop, { side: 'left', bottom: 20 }) }).left).toBe(156)
    for (const viewport of [desktop, { width: 1024, height: 600 }, { width: 700, height: 420 }]) {
      for (const expanded of [true, false]) {
        for (const side of ['left', 'right']) {
          const frame = windowRect(viewport, { expanded, bubble: bubbleRect(viewport, { side, bottom: 300 }) })
          expect(inside(frame, viewport)).toBe(true)
        }
      }
    }
  })

  it('fills a phone, above the on-screen keyboard', () => {
    const phone = { width: 390, height: 780, visibleHeight: 440, visibleTop: 0 }
    expect(windowRect(phone, { bubble: bubbleRect(phone, null) })).toEqual({ left: 0, top: 0, width: 390, height: 440 })
  })
})

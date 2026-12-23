const DAY_MINS = 24 * 60

/**
 * Start time (minutes from midnight) for a lesson dropped on the day grid.
 *
 * Works from how far the card was dragged, not from where the pointer is: a card can be
 * grabbed anywhere, and overlapping cards are drawn below their real time. Less than half
 * a row counts as no vertical move, so dragging sideways to another teacher keeps the
 * exact time (10:15 stays 10:15). Otherwise the lesson snaps to the nearest grid row.
 */
export function droppedStartMins({
  startMins,
  durationMins,
  movedPx,
  rowHeightPx,
  gridStartMins,
  slotMins,
  slotsCount,
}) {
  if (!(slotsCount > 0) || Math.abs(movedPx) < rowHeightPx / 2) return startMins
  const fromRow = (Math.max(startMins, gridStartMins) - gridStartMins) / slotMins
  let row = Math.round(fromRow + movedPx / rowHeightPx)
  row = Math.min(Math.max(0, row), slotsCount - 1)
  // A lesson can't run past midnight into the next day.
  while (row > 0 && gridStartMins + row * slotMins + durationMins > DAY_MINS) row -= 1
  return gridStartMins + row * slotMins
}

/** 610 -> "10:10", the form studioWallTimeToUtcISO reads. */
export function minsToTimeInput(mins) {
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
}

/** 610 -> "10:10 AM" */
export function minsToTimeLabel(mins) {
  const h = Math.floor(mins / 60) % 24
  return `${h % 12 || 12}:${String(mins % 60).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

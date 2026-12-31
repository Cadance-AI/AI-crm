export const IMPORT_REASON_HEADERS = ['reason for dancing', 'dancing reason', 'dance reason', 'reason to dance', 'reason']

export const IMPORT_REASON_HINT =
  'Reason for dancing (optional): Wedding Dance, Special Event, Stay in Shape, Meet New People, Try Something New, Have Fun or a custom studio reason.'

/** Warning for imported records whose reason for dancing didn't match a studio reason. */
export function unmatchedReasonWarning(records = []) {
  const unmatched = (Array.isArray(records) ? records : [])
    .filter((r) => r && !String(r.reason || '').trim() && String(r.actualReason || '').trim())
    .map((r) => String(r.actualReason).trim())
  if (!unmatched.length) return null
  const values = [...new Set(unmatched)]
  const shown = values.slice(0, 5).map((v) => `"${v}"`).join(', ')
  const more = values.length > 5 ? ` and ${values.length - 5} more` : ''
  return `${unmatched.length} record(s) had an unrecognized reason for dancing: ${shown}${more}. The text was saved as Their Words and the reason was left blank.`
}

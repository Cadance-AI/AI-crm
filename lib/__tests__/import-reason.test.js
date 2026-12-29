import { describe, it, expect } from 'vitest'
import {
  UNIVERSAL_COLUMNS,
  UNIVERSAL_COLUMNS_TOTALS_ONLY,
  suggestColumnMapping,
  applyColumnMapping,
  splitUniversalRows,
} from '../customer-migration-import'
import { parseCSVText } from '../csv-utils'
import { IMPORT_REASON_HEADERS, unmatchedReasonWarning } from '../import-reason'

describe('reason for dancing import', () => {
  it('is in both migration templates and reaches the customer row', () => {
    for (const columns of [UNIVERSAL_COLUMNS, UNIVERSAL_COLUMNS_TOTALS_ONLY]) {
      const header = columns.map((c) => c.headers[0])
      const mapping = Object.fromEntries(
        Object.entries(suggestColumnMapping(header, columns)).map(([k, v]) => [k, v.sourceIndex]),
      )
      const rows = applyColumnMapping([header, columns.map((c) => c.sample ?? '')], 0, columns, mapping)
      expect(splitUniversalRows(rows).customers[0].reasonForDancing).toBe('Wedding Dance')
    }
  })

  it('only maps matching migration headers', () => {
    expect(suggestColumnMapping(['Email', 'Reason'], UNIVERSAL_COLUMNS).reasonForDancing?.sourceIndex).toBe(1)
    expect(suggestColumnMapping(['Email', 'Cancellation reason', 'Dance'], UNIVERSAL_COLUMNS).reasonForDancing).toBeUndefined()
  })

  it('reads alternate headers in plain CSV imports', () => {
    const fields = [{ key: 'reason', header: 'reason', aliases: IMPORT_REASON_HEADERS }]
    expect(parseCSVText('Reason for Dancing\nHave Fun', fields)[0].reason).toBe('Have Fun')
    expect(parseCSVText('name\nJane', fields)[0].reason).toBe('')
  })

  it('warns only about unrecognized reasons', () => {
    expect(unmatchedReasonWarning([{ reason: 'have_fun', actualReason: 'fun' }, { reason: '' }])).toBeNull()
    expect(unmatchedReasonWarning([{ reason: null, actualReason: 'Competitive' }])).toContain('"Competitive"')
  })
})

import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/lib/hooks/usePurchaseFilterOptions', () => ({
  usePurchaseFilterOptions: () => ({ eventTypes: [], products: [], purchaseNames: [], purchaseItemNames: [] }),
}))
vi.mock('@/lib/lead-stages', async (importOriginal) => ({
  ...(await importOriginal()),
  useLeadStages: () => ({ stages: [] }),
}))

import CatalogConditionValueInput from '@/components/shared/CatalogConditionValueInput'
import { selectedSessionTypes, sessionServiceDefault, sessionServiceOptions } from '@/lib/session-filter'
import { summarizeCondition } from '@/lib/dynamic-list-normalize'
import { getActiveCustomerFilterChips } from '@/lib/customer-active-filter-chips'

const services = [
  { _id: 'g1', serviceName: 'Salsa Group', type: 'group' },
  { _id: 'p1', serviceName: 'Private 50', type: 'private' },
  { _id: 'i1', serviceName: 'Intro Lesson', type: 'intro' },
  { _id: 'x1', serviceName: 'Retired', type: 'group', isActive: false },
]

describe('session service filter', () => {
  it('starts on Any service', () => {
    expect(sessionServiceDefault('session.serviceID', 'in', [])).toEqual(['any'])
    expect(sessionServiceDefault('session.serviceID', 'not_in', [])).toEqual([])
    expect(sessionServiceDefault('session.type', 'in', [])).toEqual([])
  })

  it('reads the selected session types', () => {
    expect(selectedSessionTypes([{ field: 'session.type', operator: 'in', value: ['lesson', 'trial'] }])).toEqual(['lesson', 'trial'])
    expect(selectedSessionTypes([{ field: 'session.type', operator: 'not_in', value: ['lesson'] }])).toBeNull()
  })

  it('limits services to the selected session types and keeps chosen ones', () => {
    const labels = (types, chosen) => sessionServiceOptions(services, types, chosen).map((o) => o.label)
    expect(labels(['lesson', 'trial'])).toEqual(['Salsa Group', 'Intro Lesson'])
    expect(labels(['lesson'], ['p1'])).toEqual(['Salsa Group', 'Private 50'])
    expect(labels(null)).toEqual(['Salsa Group', 'Private 50', 'Intro Lesson'])
  })

  it('shows service names in summaries', () => {
    const condition = { field: 'session.serviceID', operator: 'in', value: ['g1'] }
    expect(summarizeCondition(condition, { sessionServices: services }, 'customer')).toContain('Salsa Group')
    const chips = getActiveCustomerFilterChips({ conditions: [condition] }, { sessionServices: services })
    expect(chips[0].label).toContain('Salsa Group')
  })

  it('replaces Any service when a specific service is picked', async () => {
    const onChange = vi.fn()
    render(
      <CatalogConditionValueInput
        entityType="customer"
        field="session.serviceID"
        operator="in"
        value={['any']}
        onChange={onChange}
        sessionServices={services}
        sessionTypes={['lesson']}
      />,
    )
    await userEvent.click(screen.getAllByText('Any service')[0])
    expect(screen.queryByText('Private 50')).toBeNull()
    await userEvent.click(screen.getByText('Salsa Group'))
    expect(onChange).toHaveBeenCalledWith(['g1'])
  })
})

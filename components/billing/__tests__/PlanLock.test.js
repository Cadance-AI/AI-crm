import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import PlanLock from '../PlanLock'

vi.mock('next/link', () => ({
  default: ({ href, children }) => <a href={href}>{children}</a>,
}))

const billingState = {
  entitlements: null,
  loading: false,
}

vi.mock('../BillingProvider', () => ({
  useBilling: () => billingState,
}))

describe('PlanLock', () => {
  it('renders the editor while enforcement is off', () => {
    billingState.entitlements = {
      enforcement: false,
      legacy: false,
      capabilities: { messagingAi: false },
    }
    render(
      <PlanLock capability="messagingAi" title="Messaging AI" requiredPlan="Growth">
        <p>Prompt editor</p>
      </PlanLock>,
    )
    expect(screen.getByText('Prompt editor')).toBeTruthy()
    expect(screen.queryByText('Messaging AI')).toBeNull()
  })

  it('shows the plan lock and keeps saved work visible when the plan turns the feature off', () => {
    billingState.entitlements = {
      enforcement: true,
      legacy: false,
      capabilities: { aiTraining: false },
    }
    render(
      <PlanLock capability="aiTraining" title="Training the AI" requiredPlan="Growth" keepVisible>
        <p>Saved training</p>
      </PlanLock>,
    )
    expect(screen.getByText('Training the AI')).toBeTruthy()
    expect(screen.getByText('Saved training')).toBeTruthy()
    expect(screen.getByText('See Growth plan')).toBeTruthy()
  })
})

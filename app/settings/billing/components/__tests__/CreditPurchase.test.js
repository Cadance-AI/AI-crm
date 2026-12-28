import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import CreditPurchase from '../CreditPurchase'
import { checkoutReturnPath } from '@/lib/checkoutReturn'

const post = vi.fn()
vi.mock('@/lib/api', () => ({ default: { post: (...args) => post(...args) } }))

function studio(locationID, name, subscribed) {
  const meter = { used: 0, limit: subscribed ? 3000 : 0, canBuy: subscribed }
  return { locationID, name, subscribed, sms: meter, calls: meter }
}

const account = {
  private: true,
  sms: { canBuy: true },
  calls: { canBuy: true },
  prices: { smsSegment: 0.03, callMinute: 0.05, minimum: 10, maximum: 10000 },
  payment: { cardCheckout: false },
  locations: [studio('a', 'Alpha', true), studio('b', 'Beta', true), studio('c', 'Gamma', false)],
}

describe('CreditPurchase', () => {
  beforeEach(() => post.mockReset())

  it('offers only subscribed studios', () => {
    render(<CreditPurchase kind="sms" account={account} locationID="" onLocationChange={() => {}} />)
    const options = [...screen.getByLabelText('Buy credits for studio').options].map((option) => option.textContent)
    expect(options).toEqual(['Choose a studio', 'Alpha', 'Beta'])
  })

  it('does not buy for a studio without a subscription', () => {
    render(<CreditPurchase kind="sms" account={account} locationID="c" onLocationChange={() => {}} />)
    expect(screen.getByText(/Gamma has no active subscription/)).toBeTruthy()
    fireEvent.click(screen.getByText('Buy credits'))
    expect(screen.getByText('Choose the studio these credits belong to.')).toBeTruthy()
    expect(post).not.toHaveBeenCalled()
  })

  it('explains the block on a studio login without a subscription', () => {
    const scoped = { ...account, sms: { canBuy: false }, locations: [account.locations[2]] }
    render(<CreditPurchase kind="sms" account={scoped} locationID="c" />)
    expect(screen.getByText(/Gamma has no active subscription/)).toBeTruthy()
    expect(screen.queryByText('Buy credits')).toBeNull()
  })

  it('clears the studio error once a studio is chosen and buys for that studio', async () => {
    post.mockResolvedValue({ success: true, data: {} })
    const { rerender } = render(<CreditPurchase kind="sms" account={account} locationID="" onLocationChange={() => {}} />)
    fireEvent.click(screen.getByText('Buy credits'))
    expect(screen.getByText('Choose the studio these credits belong to.')).toBeTruthy()
    rerender(<CreditPurchase kind="sms" account={account} locationID="b" onLocationChange={() => {}} />)
    expect(screen.queryByText('Choose the studio these credits belong to.')).toBeNull()
    fireEvent.click(screen.getByText('Buy credits'))
    const buttons = screen.getAllByRole('button', { name: 'Buy credits' })
    fireEvent.click(buttons[buttons.length - 1])
    await waitFor(() => expect(post).toHaveBeenCalled())
    expect(post.mock.calls[0][1].locationID).toBe('b')
  })
})

describe('checkoutReturnPath', () => {
  it('keeps only a billing checkout return', () => {
    expect(checkoutReturnPath('/settings/billing', '?checkout=success&session_id=cs_test_1&x=1'))
      .toBe('/settings/billing?checkout=success&session_id=cs_test_1')
    expect(checkoutReturnPath('/settings/billing', '?checkout=cancel')).toBe('/settings/billing?checkout=cancel')
    expect(checkoutReturnPath('//evil.test', '?checkout=cancel')).toBeNull()
    expect(checkoutReturnPath('/settings/billing', '?checkout=success&session_id=../x')).toBeNull()
  })
})

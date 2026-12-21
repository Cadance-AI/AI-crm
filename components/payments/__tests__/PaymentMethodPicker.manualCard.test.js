import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent, act } from '@testing-library/react'
import PaymentMethodPicker from '../PaymentMethodPicker'
import { useManualCardMode } from '@/lib/manualCardMode'
import { NO_DEVICE_PAYMENT_METHODS, PAYMENT_METHODS_WITH_SAVED_CARD, SAVED_CARD_METHOD } from '@/lib/paymentMethods'

// A form holding its method the way every real form does.
function Form({ methods = PAYMENT_METHODS_WITH_SAVED_CARD, initial = 'cash', onMethod = () => {} }) {
  const [method, setMethod] = useState(initial)
  return (
    <>
      <PaymentMethodPicker methods={methods} value={method} onChange={(m) => { setMethod(m); onMethod(m) }} />
      <output data-testid="method">{method}</output>
    </>
  )
}

const pressed = (name) => screen.getByRole('button', { name }).className.includes('studio-primary')

describe('PaymentMethodPicker — Manual card', () => {
  beforeEach(() => act(() => useManualCardMode.setState({ manual: false })))

  it('offers Manual card right next to Saved card', () => {
    render(<Form />)
    const labels = screen.getAllByRole('button').map((b) => b.textContent)
    expect(labels).toContain('Manual card')
    expect(labels.indexOf('Manual card')).toBe(labels.indexOf('Saved card') + 1)
  })

  // Manual card is charged as a saved card, so it must only appear where a saved card can
  // actually be charged — never on a record-only form.
  it('is not offered where Saved card is not', () => {
    render(<Form methods={NO_DEVICE_PAYMENT_METHODS} />)
    expect(screen.queryByRole('button', { name: 'Manual card' })).not.toBeInTheDocument()
  })

  it('picking it charges as a saved card, with manual mode on, and lights its own tile', () => {
    const onMethod = vi.fn()
    render(<Form onMethod={onMethod} />)

    fireEvent.click(screen.getByRole('button', { name: 'Manual card' }))

    expect(onMethod).toHaveBeenLastCalledWith('saved_card')
    expect(screen.getByTestId('method')).toHaveTextContent('saved_card')
    expect(useManualCardMode.getState().manual).toBe(true)
    expect(pressed('Manual card')).toBe(true)
    expect(pressed('Saved card')).toBe(false)
  })

  it('switching to Saved card or any other method turns manual mode off', () => {
    render(<Form />)
    fireEvent.click(screen.getByRole('button', { name: 'Manual card' }))

    fireEvent.click(screen.getByRole('button', { name: 'Saved card' }))
    expect(useManualCardMode.getState().manual).toBe(false)
    expect(pressed('Saved card')).toBe(true)
    expect(pressed('Manual card')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Manual card' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cash' }))
    expect(useManualCardMode.getState().manual).toBe(false)
    expect(screen.getByTestId('method')).toHaveTextContent('cash')
  })

  it('a newly opened form never inherits manual mode from the last one', () => {
    act(() => useManualCardMode.setState({ manual: true }))
    render(<Form initial="saved_card" />)
    expect(useManualCardMode.getState().manual).toBe(false)
    expect(pressed('Saved card')).toBe(true)
  })

  it('is greyed out, with the same reason, when Saved card is', () => {
    const methods = [...NO_DEVICE_PAYMENT_METHODS, { ...SAVED_CARD_METHOD, disabled: true, hint: 'Saved cards need Stripe.' }]
    render(<Form methods={methods} />)
    const manual = screen.getByRole('button', { name: 'Manual card' })
    expect(manual).toBeDisabled()
    expect(manual).toHaveAttribute('title', 'Saved cards need Stripe.')
  })
})

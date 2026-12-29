import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import VapiLlmPicker from '@/app/ai-automation/ai-calling/components/VapiLlmPicker'
import VapiTtsPicker from '@/app/ai-automation/ai-calling/components/VapiTtsPicker'

describe('AI Calling picker cards', () => {
  it('shows GPT-6 Luna with Vapi price, latency, and intelligence', () => {
    render(<VapiLlmPicker value="gpt-6-luna" onChange={() => {}} />)
    expect(screen.getByText('GPT-6 Luna')).toBeInTheDocument()
    expect(screen.getByText('$0.010/min')).toBeInTheDocument()
    expect(screen.getByText('940 ms')).toBeInTheDocument()
    expect(screen.getByText((_, el) => el?.textContent === '30 · Strong')).toBeInTheDocument()
    expect(screen.queryByText('GPT-5', { exact: true })).not.toBeInTheDocument()
  })

  it('shows Claude Sonnet 5.5 in the same $/min card format', () => {
    render(<VapiLlmPicker value="claude-sonnet-5-5" onChange={() => {}} />)
    expect(screen.getByText('Claude Sonnet 5.5')).toBeInTheDocument()
    expect(screen.getByText('$0.051/min')).toBeInTheDocument()
    expect(screen.getByText('$/min')).toBeInTheDocument()
    expect(screen.getByText('Latency')).toBeInTheDocument()
    expect(screen.getByText('Intelligence')).toBeInTheDocument()
  })

  it('remaps a retired GPT-5 save onto GPT-5.6 Luna', () => {
    render(<VapiLlmPicker value="gpt-5" onChange={() => {}} />)
    expect(screen.getByDisplayValue(/GPT-5.6 Luna/)).toBeInTheDocument()
    expect(screen.queryByText('gpt-5 (saved)')).not.toBeInTheDocument()
  })

  it('shows Eleven v4 Turbo with Humanness Index figures', () => {
    render(<VapiTtsPicker value="eleven_v4_turbo" onChange={() => {}} />)
    expect(screen.getByText('Eleven v4 Turbo')).toBeInTheDocument()
    expect(screen.getByText('71')).toBeInTheDocument()
    expect(screen.getByText('158 ms')).toBeInTheDocument()
    expect(screen.getByText('$40')).toBeInTheDocument()
    expect(screen.getByText('Rank #16')).toBeInTheDocument()
  })

  it('shows Sonic 3.6 and remaps retired Sonic 2', () => {
    const { rerender } = render(<VapiTtsPicker value="cartesia:sonic-3.6" onChange={() => {}} />)
    expect(screen.getByText('Sonic 3.6')).toBeInTheDocument()
    expect(screen.getByText('101 ms')).toBeInTheDocument()
    expect(screen.getByText('$50')).toBeInTheDocument()
    rerender(<VapiTtsPicker value="cartesia:sonic-2" onChange={() => {}} />)
    expect(screen.getByText('Sonic 3.6')).toBeInTheDocument()
    expect(screen.queryByText('Sonic 2')).not.toBeInTheDocument()
  })
})

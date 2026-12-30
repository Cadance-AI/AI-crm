import { describe, expect, it } from 'vitest'
import { displayName, displayPlace, displayRegion } from '../displayName'

describe('displayName', () => {
  it('keeps the casing people typed', () => {
    expect(displayName('Cadance QA Studio')).toBe('Cadance QA Studio')
    expect(displayName('Studio of Dance')).toBe('Studio of Dance')
  })

  it('capitalises older lowercase records', () => {
    expect(displayName('rhythm dance-studio')).toBe('Rhythm Dance-Studio')
    expect(displayName(null)).toBe('')
  })

  it('formats places', () => {
    expect(displayRegion('tx')).toBe('TX')
    expect(displayRegion('Texas')).toBe('Texas')
    expect(displayPlace({ city: 'austin', state: 'tx', country: 'usa' }, { withCountry: true })).toBe('Austin, TX, USA')
    expect(displayPlace({})).toBe('')
  })
})

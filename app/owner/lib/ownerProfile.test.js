import { describe, expect, it } from 'vitest'
import { detailsIssues, emailIssues, ownerWhen, passwordIssues } from './ownerProfile'

describe('owner profile validation', () => {
  it('accepts empty optional details and rejects a bad phone', () => {
    expect(detailsIssues({ name: 'Sam', phone: '', jobTitle: '' })).toEqual({})
    expect(detailsIssues({ name: 'S', phone: '12', jobTitle: '' })).toHaveProperty('name')
    expect(detailsIssues({ name: 'Sam', phone: '12', jobTitle: '' })).toHaveProperty('phone')
  })

  it('requires a new, matching email and the current password', () => {
    const base = { email: 'new@x.test', confirm: 'NEW@x.test', currentPassword: 'p' }
    expect(emailIssues(base, 'old@x.test')).toEqual({})
    expect(emailIssues(base, 'new@x.test')).toHaveProperty('email')
    expect(emailIssues({ ...base, confirm: 'other@x.test' }, 'old@x.test')).toHaveProperty('confirm')
    expect(emailIssues({ ...base, currentPassword: '' }, 'old@x.test')).toHaveProperty('currentPassword')
  })

  it('checks the new password', () => {
    const base = { currentPassword: 'current-pass-1', newPassword: 'another-pass-2', confirm: 'another-pass-2' }
    expect(passwordIssues(base)).toEqual({})
    expect(passwordIssues({ ...base, newPassword: 'short' })).toHaveProperty('newPassword')
    expect(passwordIssues({ ...base, newPassword: 'current-pass-1', confirm: 'current-pass-1' })).toHaveProperty('newPassword')
    expect(passwordIssues({ ...base, confirm: 'nope' })).toHaveProperty('confirm')
  })

  it('falls back for missing dates', () => {
    expect(ownerWhen(null, 'Never')).toBe('Never')
    expect(ownerWhen('nonsense', 'Never')).toBe('Never')
  })
})

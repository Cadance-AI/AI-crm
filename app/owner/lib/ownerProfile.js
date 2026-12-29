const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const SECURITY_EVENTS = {
  signed_in: 'Signed in',
  password_changed: 'Password changed',
  email_changed: 'Email changed',
  sessions_ended: 'Other devices signed out',
}

export function detailsIssues({ name, phone, jobTitle }) {
  const issues = {}
  const cleanName = name.trim()
  if (cleanName.length < 2 || cleanName.length > 80) issues.name = 'Name must be between 2 and 80 characters.'
  const cleanPhone = phone.trim()
  const digits = cleanPhone.replace(/\D/g, '')
  if (cleanPhone && (!/^\+?[\d\s().-]+$/.test(cleanPhone) || digits.length < 7 || digits.length > 15 || cleanPhone.length > 24)) {
    issues.phone = 'Enter a valid phone number.'
  }
  if (jobTitle.trim().length > 80) issues.jobTitle = 'Job title must be 80 characters or fewer.'
  return issues
}

export function emailIssues({ email, confirm, currentPassword }, currentEmail) {
  const issues = {}
  const next = email.trim().toLowerCase()
  if (!next || next.length > 254 || !EMAIL.test(next)) issues.email = 'Enter a valid email address.'
  else if (next === String(currentEmail || '').toLowerCase()) issues.email = 'This is already your email address.'
  else if (confirm.trim().toLowerCase() !== next) issues.confirm = 'The email addresses do not match.'
  if (!currentPassword) issues.currentPassword = 'Enter your current password.'
  return issues
}

export function passwordRules(value) {
  return [
    { label: 'At least 10 characters', met: value.length >= 10 },
    { label: 'A letter', met: /[A-Za-z]/.test(value) },
    { label: 'A number', met: /\d/.test(value) },
  ]
}

export function passwordIssues({ currentPassword, newPassword, confirm }) {
  const issues = {}
  if (!currentPassword) issues.currentPassword = 'Enter your current password.'
  if (passwordRules(newPassword).some((rule) => !rule.met)) {
    issues.newPassword = 'Use at least 10 characters, with a letter and a number.'
  } else if (new TextEncoder().encode(newPassword).length > 72) {
    issues.newPassword = 'Use 72 characters or fewer.'
  } else if (newPassword === currentPassword) {
    issues.newPassword = 'Choose a password different from your current one.'
  }
  if (!issues.newPassword && newPassword !== confirm) issues.confirm = 'The new passwords do not match.'
  return issues
}

export function ownerWhen(value, fallback = 'Not recorded yet') {
  if (!value) return fallback
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return fallback
  return date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

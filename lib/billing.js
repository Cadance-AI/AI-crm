import api from './api'

export const PLAN_LABELS = {
  studio: 'Studio',
  growth: 'Growth',
  scale: 'Scale',
  legacy: 'Legacy',
}

export function planLabel(code) {
  return PLAN_LABELS[code] || 'Studio'
}

export async function loadEntitlements() {
  return api.get('/api/billing/entitlements')
}

export async function loadPlans() {
  return api.get('/api/billing/plans')
}

export async function loadUsage() {
  return api.get('/api/billing/usage')
}

export function capabilityLocked(entitlements, capability) {
  if (!entitlements) return false
  if (!entitlements.enforcement) return false
  if (entitlements.legacy) return false
  return entitlements.capabilities?.[capability] === false
}

export function priceLabel(plan) {
  if (!plan?.pricesApproved || plan.monthlyPrice == null) return 'Price not set'
  return `$${plan.monthlyPrice}`
}

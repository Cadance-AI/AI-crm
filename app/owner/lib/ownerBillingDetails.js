'use client'

const STORAGE_KEY = 'cadance_owner_billing_details'

export const DEFAULT_BILLING_DETAILS = {
  companyName: 'Cadance AI',
  department: 'Billing',
  address: 'Add your company address',
  taxId: 'Add VAT / GST / Tax ID',
}

export function getOwnerBillingDetails() {
  if (typeof window === 'undefined') return { ...DEFAULT_BILLING_DETAILS }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_BILLING_DETAILS }
    return { ...DEFAULT_BILLING_DETAILS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_BILLING_DETAILS }
  }
}

export function setOwnerBillingDetails(next) {
  const cleaned = {
    companyName: String(next.companyName || '').trim() || DEFAULT_BILLING_DETAILS.companyName,
    department: String(next.department || '').trim(),
    address: String(next.address || '').trim(),
    taxId: String(next.taxId || '').trim(),
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned))
  return cleaned
}

export function formatBillingDetailsBlock(details) {
  const d = details || DEFAULT_BILLING_DETAILS
  return [d.companyName, d.department, d.address, d.taxId ? `Tax ID: ${d.taxId}` : '']
    .filter(Boolean)
    .join('\n')
}

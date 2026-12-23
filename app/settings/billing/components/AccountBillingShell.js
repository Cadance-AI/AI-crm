'use client'

import { cn } from '@/lib/utils'

export const ACCOUNT_NAV = [
  {
    id: 'plans',
    label: 'Plans',
    items: [
      { id: 'overview', label: 'Overview' },
      { id: 'plans', label: 'Subscriptions' },
    ],
  },
  {
    id: 'usage',
    label: 'Usage & Limits',
    items: [
      { id: 'locations', label: 'Locations' },
      { id: 'sms', label: 'SMS Segments' },
      { id: 'call-minutes', label: 'Call Minutes' },
    ],
  },
  {
    id: 'billing',
    label: 'Billing',
    items: [
      { id: 'transactions', label: 'Transactions' },
      { id: 'tips', label: 'Tips' },
      { id: 'payment-methods', label: 'Payment Methods' },
    ],
  },
  {
    id: 'company',
    label: 'Company',
    items: [{ id: 'company', label: 'Company Info' }],
  },
]

export default function AccountBillingShell({ active, onChange, children }) {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-6 lg:flex-row">
      <aside className="scrollbar-hide w-full shrink-0 lg:sticky lg:top-0 lg:max-h-[calc(100vh-8rem)] lg:w-52 lg:self-start lg:overflow-y-auto">
        <h1 className="px-3 text-[20px] font-semibold text-[#33475b]">Account & Billing</h1>
        <nav className="mt-5 space-y-5">
          {ACCOUNT_NAV.map((group) => (
            <div key={group.id}>
              <p className="px-3 text-sm font-semibold text-[#33475b]">{group.label}</p>
              <div className="mt-1">
                {group.items.map((item) => {
                  const selected = active === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChange(item.id)}
                      className={cn(
                        'flex w-full rounded-md px-3 py-1.5 text-left text-sm',
                        selected
                          ? 'bg-[#f5f8fa] font-medium text-[#33475b]'
                          : 'text-[#516f90] hover:bg-[#f5f8fa] hover:text-[#33475b]',
                      )}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1 space-y-4">{children}</div>
    </div>
  )
}

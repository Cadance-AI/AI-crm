'use client'

import { useEffect, useState } from 'react'
import MainLayout from '@/components/layout/MainLayout'
import { getCurrentUser } from '@/lib/auth'
import api from '@/lib/api'
import AccountBillingShell from './components/AccountBillingShell'
import UsageMeter from './components/UsageMeter'
import InvoicesTab from './components/InvoicesTab'
import PlansTab from './components/PlansTab'
import TipsTab from './components/TipsTab'
import { BouncedCheckFeeSettings } from './components/OverviewTab'
import { PLAN_CATALOG, formatMoney } from './components/billingData'

function countFrom(payload) {
  if (Array.isArray(payload)) return payload.length
  if (Array.isArray(payload?.data)) return payload.data.length
  if (Array.isArray(payload?.users)) return payload.users.length
  if (Array.isArray(payload?.locations)) return payload.locations.length
  return null
}

function ReservedSlot({ title, children }) {
  return (
    <section className="rounded-2xl border border-dashed border-border bg-card p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reserved for Cadance plan billing</p>
      <h2 className="mt-1 text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{children}</p>
    </section>
  )
}

export default function BillingPage() {
  const [active, setActive] = useState('overview')
  const [payments, setPayments] = useState([])
  const [activePackages, setActivePackages] = useState([])
  const [loadingBilling, setLoadingBilling] = useState(true)
  const [seatsUsed, setSeatsUsed] = useState(null)
  const [locationsUsed, setLocationsUsed] = useState(null)
  const [account, setAccount] = useState({ name: 'Studio', email: '', contact: '' })

  useEffect(() => {
    const user = getCurrentUser()
    setAccount({
      name: user?.organisationID?.name || user?.organisationName || user?.name || 'Studio',
      email: user?.email || '',
      contact: user?.name || '',
    })

    async function loadBillingData() {
      const [payRes, pkgRes, userRes, locationRes] = await Promise.all([
        api.get('/api/payment?limit=50'),
        api.get('/api/customer-package?status=active&limit=100'),
        api.get('/api/user?limit=200&status=active'),
        api.get('/api/location?limit=200'),
      ])
      if (payRes.success) setPayments(payRes.data || [])
      if (pkgRes.success) setActivePackages(pkgRes.data || [])
      if (userRes.success) setSeatsUsed(userRes.pagination?.total ?? countFrom(userRes.data))
      if (locationRes.success) setLocationsUsed(locationRes.pagination?.total ?? countFrom(locationRes.data))
      setLoadingBilling(false)
    }
    loadBillingData()
  }, [])

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  const totalCollected = payments
    .filter((p) => p.type !== 'refund' && p.status === 'completed' && new Date(p.createdAt) >= monthStart)
    .reduce((sum, p) => sum + Number(p.amount), 0)

  const outstanding = activePackages
    .filter((cp) => cp.paymentStatus !== 'paid')
    .reduce((sum, cp) => sum + Math.max(0, (cp.totalPaid ?? 0) - (cp.amountCollected ?? 0)), 0)

  return (
    <MainLayout title="Account & Billing" subtitle="Studio plan, usage, and family payments">
      <AccountBillingShell active={active} onChange={setActive}>
        {active === 'overview' && (
          <>
            <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#ff7a59] text-sm font-semibold text-white">
                    {(account.name || 'S').slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-[22px] font-semibold leading-none text-[#33475b]">{account.name}</h2>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActive('plans')}
                    className="h-9 rounded-full border border-[#cbd6e2] bg-white px-4 text-sm font-medium text-[#33475b] hover:bg-[#f5f8fa]"
                  >
                    Manage subscriptions
                  </button>
                  <button
                    type="button"
                    onClick={() => setActive('seats')}
                    className="h-9 rounded-full border border-[#cbd6e2] bg-white px-4 text-sm font-medium text-[#33475b] hover:bg-[#f5f8fa]"
                  >
                    Add seats
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Plan changes are handled by Cadance while checkout is off"
                    className="h-9 rounded-full bg-[#ff7a59] px-4 text-sm font-semibold text-white"
                  >
                    Talk to Sales
                  </button>
                </div>
              </div>

              <p className="mt-4 text-sm text-[#516f90]">
                Primary contact: <span className="text-[#33475b]">{account.contact || '—'}</span>
                {account.email ? <span className="text-[#33475b]"> · {account.email}</span> : null}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
                <div>
                  <p className="text-sm text-[#516f90]">Your subscription</p>
                  <ul className="mt-3 space-y-2 text-sm text-[#33475b]">
                    <li>Cadance plan — assigned when plan billing is connected</li>
                    <li>{seatsUsed == null ? '—' : seatsUsed} staff seats in use</li>
                    <li>{locationsUsed == null ? '—' : locationsUsed} locations</li>
                  </ul>
                </div>
                <div>
                  <p className="text-sm text-[#516f90]">Your Next Payment</p>
                  <p className="mt-2 text-[28px] font-semibold leading-none text-[#33475b]">—</p>
                  <p className="mt-2 text-sm text-[#516f90]">
                    The Cadance invoice appears here when checkout is on.
                  </p>
                  <p className="mt-3 text-sm text-[#33475b]">No card on file</p>
                  <button
                    type="button"
                    onClick={() => setActive('transactions')}
                    className="mt-2 text-sm font-medium text-[#0091ae] hover:underline"
                  >
                    View invoices
                  </button>
                  <p className="mt-2 text-xs text-[#516f90]">
                    Family payments this month: {loadingBilling ? '—' : formatMoney(totalCollected)}. Outstanding: {loadingBilling ? '—' : formatMoney(outstanding)}.
                  </p>
                </div>
                <div>
                  <p className="text-sm text-[#516f90]">Next Renewal</p>
                  <p className="mt-2 text-[28px] font-semibold leading-none text-[#33475b]">—</p>
                  <p className="mt-2 text-sm text-[#516f90]">Renewal date follows the Cadance plan.</p>
                  <p className="mt-1 text-sm text-[#516f90]">Billed monthly once a plan is assigned.</p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <UsageMeter
                title="Seats"
                used={seatsUsed}
                limit={null}
                unit="staff seats"
                tier="Included seats come from the Cadance plan"
                primaryLabel="Add seats"
                onPrimary={() => setActive('seats')}
                secondaryLabel="Manage usage"
                onSecondary={() => setActive('seats')}
                note="The bar fills when the plan’s seat limit is connected."
              />
              <UsageMeter
                title="AI Replies"
                used={null}
                limit={null}
                unit="replies"
                tier="Monthly reply allowance"
                primaryLabel="Add credits"
                primaryDisabled
                secondaryLabel="Manage usage"
                onSecondary={() => setActive('ai-replies')}
                note="Reply usage, the 80 percent warning, and the trial cap land here with plan billing."
              />
            </div>
          </>
        )}

        {active === 'plans' && (
          <>
            <PlansTab plans={PLAN_CATALOG} />
            <ReservedSlot title="Cadance plan cards">
              These plan cards stay the studio software plans. When Cadance plan billing is added, this section can show the live plan, seats, locations, and whether card checkout is on. Prices stay hidden until they are approved.
            </ReservedSlot>
          </>
        )}

        {active === 'seats' && (
          <UsageMeter
            title="Seats"
            used={seatsUsed}
            limit={null}
            unit="staff seats"
            note="Staff seats in use now. The included seat count belongs to the Cadance plan and is left open for that billing work."
          />
        )}
        {active === 'locations' && (
          <UsageMeter
            title="Locations"
            used={locationsUsed}
            limit={null}
            unit="locations"
            note="Active studio locations. The location allowance belongs to the Cadance plan."
          />
        )}
        {active === 'ai-replies' && (
          <UsageMeter
            title="AI replies"
            used={null}
            limit={null}
            unit="replies"
            note="Reserved for monthly AI replies, the 80 percent warning, and the trial reply cap from Cadance plan billing."
          />
        )}
        {active === 'phone-minutes' && (
          <UsageMeter
            title="Phone minutes"
            used={null}
            limit={null}
            unit="minutes"
            note="Reserved for AI phone minutes on the Scale plan. The meter is here so that usage can land without another layout change."
          />
        )}

        {active === 'transactions' && <InvoicesTab payments={payments} loading={loadingBilling} />}
        {active === 'tips' && <TipsTab />}
        {active === 'payment-methods' && (
          <ReservedSlot title="Payment methods">
            Card billing for the Cadance plan is not on this branch. This panel is the place for the saved card and invoice list when that billing work is connected. Family card charges stay with the payment screens.
          </ReservedSlot>
        )}
        {active === 'company' && <BouncedCheckFeeSettings />}
      </AccountBillingShell>
    </MainLayout>
  )
}

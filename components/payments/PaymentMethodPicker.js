'use client'

import { useEffect, useState } from 'react'
import { Banknote, CreditCard, FileCheck2, Keyboard, Landmark, Link2, MoreHorizontal, Smartphone, Wallet, WalletCards } from 'lucide-react'
import { MANUAL_CARD_METHOD } from '@/lib/paymentMethods'
import { useManualCardMode } from '@/lib/manualCardMode'

// Shared payment-method control — every payment surface (Pay Now balance,
// pay-installment, new enrollment/package, membership assign, event
// purchases) renders this instead of its own <select> so the method picker
// looks and behaves identically everywhere.
const METHOD_ICONS = {
  cash: Banknote,
  cheque: FileCheck2,
  card: CreditCard,
  ach: Landmark,
  terminal: Smartphone,
  wallet: Wallet,
  link: Link2,
  saved_card: WalletCards,
  manual_card: Keyboard,
}

// What a studio takes payment by day to day, in this exact order; everything
// else in a caller's `methods` list sits behind "More" instead of crowding the
// default view. A caller's own list still decides what's offered at all — this
// only decides what's shown first, and in what order.
const PRIMARY_ORDER = ['terminal', 'saved_card', 'manual_card', 'cash', 'wallet', 'ach', 'link']

// "Manual card" (a card read out over the phone) is offered wherever "Saved card" is,
// because it is charged the same way — see MANUAL_CARD_METHOD. Adding it here rather than to
// each form's list puts it on every payment surface that can charge a saved card, and
// nowhere that cannot.
function withManualCard(methods) {
  const saved = methods.find((m) => m.value === 'saved_card')
  if (!saved || methods.some((m) => m.value === MANUAL_CARD_METHOD.value)) return methods
  const manual = saved.disabled ? { ...MANUAL_CARD_METHOD, disabled: true, hint: saved.hint } : MANUAL_CARD_METHOD
  const at = methods.indexOf(saved) + 1
  return [...methods.slice(0, at), manual, ...methods.slice(at)]
}

export default function PaymentMethodPicker({ methods: offered, value: rawValue, onChange: rawOnChange, className }) {
  const methods = withManualCard(offered)
  const manual = useManualCardMode((s) => s.manual)
  const setManual = useManualCardMode((s) => s.setManual)

  // A fresh form never starts in manual mode inherited from the last one.
  useEffect(() => {
    setManual(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The form's method is "saved_card" for both; which tile is lit depends on the mode.
  const value = rawValue === 'saved_card' && manual ? MANUAL_CARD_METHOD.value : rawValue
  const onChange = (next) => {
    if (next === MANUAL_CARD_METHOD.value) {
      setManual(true)
      rawOnChange('saved_card')
    } else {
      setManual(false)
      rawOnChange(next)
    }
  }

  const primary = PRIMARY_ORDER.map((v) => methods.find((m) => m.value === v)).filter(Boolean)
  const secondary = methods.filter((m) => !PRIMARY_ORDER.includes(m.value))

  // Starts expanded if the current value is already one of the "more" methods
  // (e.g. a draft loaded with method: "cheque") — collapsing it would hide the
  // very button showing what's selected.
  const [expanded, setExpanded] = useState(() => secondary.some((m) => m.value === value))
  useEffect(() => {
    if (secondary.some((m) => m.value === value)) setExpanded(true)
    // Only widening (never re-collapsing) on a value change from outside, so this
    // doesn't fight a staff member who just clicked "More" themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const visible = expanded || secondary.length === 0 ? [...primary, ...secondary] : primary

  return (
    <div
      className={`grid gap-1.5 ${className || ''}`}
      // Fixed at `repeat(methods.length, 1fr)` squeezed every option into one row no
      // matter how many there were — fine at 4-5 methods, unreadable once cheque/ACH
      // pushed it to 7. auto-fit (not auto-fill) sizes columns to a sane minimum,
      // wraps the rest onto new rows, and — unlike auto-fill — collapses any empty
      // trailing column tracks instead of reserving their width as dead space.
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(72px, 1fr))' }}
    >
      {visible.map((m) => {
        const Icon = METHOD_ICONS[m.value]
        const active = value === m.value
        return (
          <button
            key={m.value}
            type="button"
            // A method shown but not usable here (e.g. Share Link with no card processor):
            // greyed out, with the reason as its tooltip.
            disabled={m.disabled}
            title={m.disabled ? m.hint : undefined}
            onClick={() => onChange(m.value)}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-2.5 text-[10.5px] font-medium transition-all ${
              m.disabled
                ? 'cursor-not-allowed border-border bg-muted/40 text-muted-foreground/50'
                : active
                ? 'border-[var(--studio-primary)] bg-[var(--studio-primary)]/10 text-[var(--studio-primary)] shadow-sm'
                : 'border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground'
            }`}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {m.label}
          </button>
        )
      })}
      {!expanded && secondary.length > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border py-2.5 text-[10.5px] font-medium text-muted-foreground transition-all hover:border-foreground/30 hover:text-foreground"
        >
          <MoreHorizontal className="h-4 w-4" />
          More
        </button>
      )}
    </div>
  )
}

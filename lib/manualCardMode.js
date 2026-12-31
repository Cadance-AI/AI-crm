'use client'

import { useEffect } from 'react'
import { create } from 'zustand'

/**
 * Whether staff picked "Manual card" rather than "Saved card".
 *
 * Both charge the same way (method "saved_card" + the card's pm_ id), so a form only ever
 * holds "saved_card" as its method. The difference is only which UI SavedCardField shows:
 * the saved-card list, or Stripe's card entry form. PaymentMethodPicker and SavedCardField
 * are siblings in every form, so this small shared flag connects them without every form
 * having to learn a new method value.
 *
 * PaymentMethodPicker resets it whenever it mounts or another method is picked, so it never
 * leaks from one form into the next.
 *
 * `savedVersion` goes up each time a card is saved manually, so any other SavedCardField on
 * screen (e.g. an autopay card picker) refreshes its list and can offer the new card.
 */
export const useManualCardMode = create((set) => ({
  manual: false,
  savedVersion: 0,
  setManual: (manual) => set({ manual: Boolean(manual) }),
  cardSaved: () => set((s) => ({ savedVersion: s.savedVersion + 1 })),
}))

/**
 * For a plain <select> of payment methods (no PaymentMethodPicker): shows "Manual card" as
 * its own option while the form itself only ever holds "saved_card". Resets manual mode when
 * the form mounts, as PaymentMethodPicker does.
 */
export function useCardMethodSelect() {
  const manual = useManualCardMode((s) => s.manual)
  const setManual = useManualCardMode((s) => s.setManual)
  useEffect(() => {
    setManual(false)
  }, [setManual])
  return {
    // The option to show as selected for the form's method.
    selectValue: (method) => (method === 'saved_card' && manual ? 'manual_card' : method),
    // The method to store for the option staff picked.
    methodFor: (option) => {
      setManual(option === 'manual_card')
      return option === 'manual_card' ? 'saved_card' : option
    },
  }
}

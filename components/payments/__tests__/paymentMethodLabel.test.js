import { describe, expect, it } from "vitest"
import { paymentMethodLabel } from "@/lib/paymentMethods"

describe("paymentMethodLabel", () => {
  it("shows stored methods the way staff read them", () => {
    expect(["saved_card", "ach", "card", "other", "bank_transfer"].map(paymentMethodLabel)).toEqual(["Saved card", "ACH", "Card", "Other", "Bank transfer"])
    expect(paymentMethodLabel(undefined)).toBe("—")
  })
})

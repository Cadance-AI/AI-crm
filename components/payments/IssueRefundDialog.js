"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/api";
import { formatDate } from "@/lib/utils";
import {
  methodLabel as refundMethodLabel,
  paymentProcessor,
  refundActionLabel,
  refundDestinationsFor,
  refundOutcome,
} from "@/lib/refund-destinations";

function FormField({ label, required, children }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[12px] font-medium text-muted-foreground">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

// Refund one Payment History row.
//
// Destinations come from lib/refund-destinations.js, which mirrors the server: only a
// payment charged through Stripe/Clover can go back to a card (and only to its own
// charge); cash never touches a card; wallet payments go back to the wallet; a manual
// entry recorded by mistake can be reversed with no money moving.

export default function IssueRefundDialog({ open, onClose, payment, customerID, onSuccess }) {
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const maxRefundable = Math.max(
    0,
    Number(
      payment?.refundableRemaining ??
        payment?.amount ??
        0,
    ),
  );
  const enteredAmount = parseFloat(amount);
  const overRemaining =
    amount !== "" && !isNaN(enteredAmount) && enteredAmount > maxRefundable;
  const destinations = refundDestinationsFor(payment);
  const validAmount = !isNaN(enteredAmount) && enteredAmount > 0 && !overRemaining;
  const outcome = validAmount ? refundOutcome(payment, destination, enteredAmount) : null;

  useEffect(() => {
    if (!open || !payment) return;
    setAmount(maxRefundable > 0 ? maxRefundable.toFixed(2) : "");
    setDestination("");
    setNotes("");
  }, [open, payment, maxRefundable]);

  function reset() {
    setAmount("");
    setDestination("");
    setNotes("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0 || num > maxRefundable || !destination) return;
    const choice = destinations.find((d) => d.value === destination);
    if (!choice) return;
    setSaving(true);
    // Bound to this Payment History row: the server refunds only this payment, and
    // only sends money to a card when the choice is the card and this payment was
    // charged on one.
    const res = await api.post("/api/payment/refund", {
      customerID,
      paymentID: payment._id,
      ...choice.request,
      amount: num,
      notes: notes.trim() || undefined,
    });
    if (res.success) {
      toast.success(destination === "correction" ? "Entry reversed." : "Refund recorded.");
      reset();
      onSuccess();
      onClose();
    } else {
      toast.error(res.error || "Failed to issue refund.");
    }
    setSaving(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Issue Refund</DialogTitle>
        </DialogHeader>
        {payment && (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-border bg-muted/30 px-3 py-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                Original payment
              </p>
              <p className="mt-0.5 text-[16px] font-semibold text-foreground">
                ${Number(payment.amount).toFixed(2)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {formatDate(payment.createdAt)} · {refundMethodLabel(payment.method)}
                {paymentProcessor(payment) ? ` (${paymentProcessor(payment)})` : " (recorded, no card charge)"}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wide text-rose-600">
                Left to refund
              </p>
              <p className="mt-0.5 text-[16px] font-semibold text-rose-700">
                ${maxRefundable.toFixed(2)}
              </p>
              <p className="text-[11px] text-rose-600/80">
                {maxRefundable < Number(payment.amount)
                  ? "Partial remaining"
                  : "Full amount available"}
              </p>
            </div>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          <FormField label="Refund amount" required>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-medium text-rose-600">
                $
              </span>
              <input
                type="number"
                min="0.01"
                step="any"
                max={maxRefundable}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                aria-invalid={overRemaining}
                className={`h-10 w-full rounded-lg border pl-7 pr-3 text-[14px] font-medium outline-none focus:ring-2 ${
                  overRemaining
                    ? "border-rose-500 bg-rose-50 focus:border-rose-500 focus:ring-rose-100"
                    : "border-rose-200 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-100"
                }`}
              />
            </div>
            {overRemaining && (
              <p className="mt-1.5 flex items-start gap-1.5 text-[12px] text-rose-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Only ${maxRefundable.toFixed(2)} is left to refund. Enter that amount or less.
                </span>
              </p>
            )}
          </FormField>
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-[12px] font-medium text-muted-foreground">
              Refund to<span className="text-destructive ml-0.5">*</span>
            </legend>
            {destinations.map((d) => (
              <label
                key={d.value}
                className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                  destination === d.value
                    ? "border-rose-300 bg-rose-50 ring-1 ring-rose-200"
                    : "border-border hover:bg-muted/40"
                }`}
              >
                <input
                  type="radio"
                  name="refund-destination"
                  value={d.value}
                  checked={destination === d.value}
                  onChange={() => setDestination(d.value)}
                  className="mt-0.5 accent-brand"
                />
                <span>
                  <span className="block text-[13px] font-medium text-foreground">{d.label}</span>
                  <span className="block text-[11px] text-muted-foreground">{d.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {outcome && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{outcome}</span>
            </div>
          )}
          <FormField label="Reason (optional)">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Class cancelled"
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-[13px] outline-none focus:border-primary"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                reset();
                onClose();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={
                saving ||
                !destination ||
                maxRefundable <= 0 ||
                !amount ||
                parseFloat(amount) <= 0 ||
                parseFloat(amount) > maxRefundable
              }
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {saving ? "Saving…" : validAmount ? refundActionLabel(destination, enteredAmount) : "Issue Refund"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

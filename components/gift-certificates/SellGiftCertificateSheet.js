"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Gift, Loader2, Plus, Printer, Trash2 } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import LocationSelector from "@/components/shared/LocationSelector";
import PaymentMethodPicker from "@/components/payments/PaymentMethodPicker";
import { resolvePaymentMethod } from "@/components/payments/useDefaultPaymentMethod";
import CheckNumberField from "@/components/payments/CheckNumberField";
import SavedCardField from "@/components/payments/SavedCardField";
import { SendLinkChannelPicker } from "@/components/payments/SendPaymentLinkMenu";
import { useStripeConnection } from "@/app/settings/payments/stripe/useStripeConnection";
import api from "@/lib/api";
import { fetchWalletBalance } from "@/lib/wallet";
import { nameWithMembers } from "@/lib/utils";
import { openCheckoutTab, navigateCheckoutTab, closeCheckoutTab } from "@/lib/clover";
import { GIFT_PAYMENT_METHODS, giftTotal, isPaidGift, isStripeMethod, lineTotal, money, needsPayer, sellableServices } from "@/lib/gift-certificates";
import PendingPayment from "./PendingPayment";
import GiftCertificateCard from "./GiftCertificateCard";

const field =
  "h-9 w-full rounded-lg border border-border bg-background px-3 text-[12px] text-foreground outline-none focus:border-primary";
const labelClass = "mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground";

const emptyLine = () => ({ serviceID: "", quantity: 1, discountType: "none", discountAmount: "" });
const emptyForm = () => ({
  locationID: "",
  type: "services",
  lines: [emptyLine()],
  amount: "",
  purchaserName: "",
  purchaserEmail: "",
  purchaserPhone: "",
  recipientName: "",
  message: "",
  delivery: "email",
  // null until staff pick one; payMethod supplies the default.
  method: null,
  checkNumber: "",
  readerID: "",
  // Wallet / saved card: the customer on file who is paying.
  payer: null,
  savedCardID: "",
  // Share Link: how the link reaches the purchaser.
  channel: "email",
});
const newRequestKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const submitLabel = (method, total) =>
  ({
    link: "Send payment link",
    ach: "Open bank checkout",
    saved_card: `Charge saved card ${money(total)}`,
    wallet: `Pay ${money(total)} from wallet`,
  })[method] || (isStripeMethod(method) ? `Charge ${money(total)}` : "Record payment & create certificate");

/**
 * The recipient's printed name. Suggests matching customers as you type, but any name can be
 * typed: the recipient is often someone who isn't a customer yet.
 */
function RecipientField({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [highlight, setHighlight] = useState(-1);

  useEffect(() => {
    const term = value.trim();
    if (!open || term.length < 2) {
      setResults([]);
      return undefined;
    }
    let stale = false;
    const timer = setTimeout(async () => {
      const res = await api.get(`/api/customer?limit=8&search=${encodeURIComponent(term)}`);
      if (!stale) {
        setResults(res.success && Array.isArray(res.data) ? res.data : []);
        setHighlight(-1);
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [open, value]);

  const pick = (customer) => {
    onChange(nameWithMembers(customer));
    setOpen(false);
  };
  const onKeyDown = (e) => {
    if (!open || !results.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setHighlight((h) => (h + step + results.length) % results.length);
    } else if (e.key === "Enter" && highlight >= 0) {
      e.preventDefault();
      pick(results[highlight]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <input
        id="gift-recipient"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="gift-recipient-options"
        className={field}
        value={value}
        placeholder="Type a name or pick a customer"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // Delayed so a click on a suggestion lands before the list closes.
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        autoComplete="off"
      />
      {open && results.length > 0 && (
        <ul id="gift-recipient-options" role="listbox" className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-border bg-background py-1 shadow-lg">
          {results.map((c, i) => (
            <li
              key={c._id}
              role="option"
              aria-selected={i === highlight}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(c)}
              className={`cursor-pointer px-3 py-1.5 text-[12px] ${i === highlight ? "bg-muted" : "hover:bg-muted/50"}`}
            >
              {nameWithMembers(c)}
              {c.phoneNumber && <span className="ml-2 text-[11px] text-muted-foreground">{c.phoneNumber}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The existing customer paying by wallet or saved card. */
function PayerSearch({ payer, onChange }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (payer) return undefined;
    let stale = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await api.get(`/api/customer?limit=10&search=${encodeURIComponent(search.trim())}`);
      if (stale) return;
      setResults(res.success && Array.isArray(res.data) ? res.data : []);
      setSearching(false);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [payer, search]);

  if (payer) {
    return (
      <div className="mt-2 flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-[12px]">
        <span>Paying customer: <span className="font-semibold">{nameWithMembers(payer)}</span></span>
        <button type="button" onClick={() => onChange(null)} className="text-[11px] font-semibold text-brand hover:underline">Change</button>
      </div>
    );
  }
  return (
    <div className="mt-2 space-y-1">
      <input aria-label="Paying customer" placeholder="Search the paying customer…" className={field} value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
      <div className="max-h-36 overflow-y-auto rounded-lg border border-border bg-background">
        {searching && !results.length ? (
          <p className="px-3 py-2 text-[11px] text-muted-foreground">Searching…</p>
        ) : !results.length ? (
          <p className="px-3 py-2 text-[11px] text-muted-foreground">No customers found.</p>
        ) : (
          results.map((c) => (
            <button key={c._id} type="button" onClick={() => onChange(c)} className="block w-full px-3 py-2 text-left text-[12px] hover:bg-muted/50">
              {nameWithMembers(c)}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/** Build the gift, take the purchaser's details and payment, then show the certificate. */
export default function SellGiftCertificateSheet({ open, onClose, onSold }) {
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(emptyForm);
  const [services, setServices] = useState([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sold, setSold] = useState(null);
  const [readers, setReaders] = useState(null);
  // One key per sale, so a double click or a retry cannot sell it twice.
  const requestKey = useRef(newRequestKey());

  const set = (patch) => {
    setError("");
    setForm((f) => ({ ...f, ...patch }));
  };

  const loadServices = async () => {
    setLoadingServices(true);
    const res = await api.get("/api/calendar-service?limit=500");
    if (res.success) setServices(Array.isArray(res.data) ? res.data : []);
    else setError(res.error || "Couldn't load your services.");
    setLoadingServices(false);
  };

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setForm(emptyForm());
    setSold(null);
    setError("");
    setSaving(false);
    requestKey.current = newRequestKey();
    loadServices();
  }, [open]);

  // Nothing to pick until the studio is known: each studio has its own services and prices.
  // The studio's Stripe card readers, for an in-person payment.
  useEffect(() => {
    setReaders(null);
    setForm((f) => (f.readerID ? { ...f, readerID: "" } : f));
    if (!open || !form.locationID) return undefined;
    let stale = false;
    api.get(`/api/payments/stripe/readers?locationID=${encodeURIComponent(form.locationID)}`).then((res) => {
      if (stale) return;
      const list = res?.success && Array.isArray(res.data) ? res.data : [];
      setReaders(list);
      setForm((f) => ({ ...f, readerID: list.length === 1 ? list[0]._id : "" }));
    });
    return () => {
      stale = true;
    };
  }, [open, form.locationID]);

  // Every charged method goes through this studio's Stripe account, and nothing else.
  const stripe = useStripeConnection(form.locationID || undefined);
  const stripeReady = stripe.status === "connected" && stripe.chargesEnabled;
  const stripeLoading = stripe.status === "loading";
  const methods = useMemo(
    () =>
      GIFT_PAYMENT_METHODS.map((m) =>
        isStripeMethod(m.value) && !stripeReady && !stripeLoading
          ? { ...m, disabled: true, hint: "Needs Stripe. Connect it in Settings → Integrations." }
          : m,
      ),
    [stripeReady, stripeLoading],
  );
  // Derived on every render, so a stale "disconnected" while Stripe loads cannot
  // leave the form stuck on Cash once this studio's reader is known.
  const terminalAvailable = !form.locationID ? false : readers === null ? null : readers.length > 0;
  const payMethod = resolvePaymentMethod(form.method, terminalAvailable, methods);

  // The paying customer's wallet, for a wallet sale.
  const [walletBalance, setWalletBalance] = useState(null);
  const payerID = form.payer?._id;
  useEffect(() => {
    setWalletBalance(null);
    if (payMethod !== "wallet" || !payerID) return undefined;
    let stale = false;
    fetchWalletBalance(payerID).then((balance) => !stale && setWalletBalance(balance));
    return () => {
      stale = true;
    };
  }, [payMethod, payerID]);
  const setSavedCard = useCallback((savedCardID) => set({ savedCardID }), []);

  // Where a card sale lands once Stripe has answered.
  const paymentChanged = useCallback((certificate) => {
    setSold((current) => ({ ...current, certificate }));
    if (certificate.status === "unclaimed") {
      toast.success("Payment received. Gift certificate created");
      onSold?.(certificate);
    }
  }, [toast, onSold]);

  const retryPayment = () => {
    requestKey.current = newRequestKey();
    setSold(null);
    setError("");
    setStep(2);
  };

  const catalog = useMemo(
    () => (form.locationID ? sellableServices(services, form.locationID) : []),
    [services, form.locationID],
  );
  const byID = useMemo(() => new Map(catalog.map((s) => [String(s._id), s])), [catalog]);
  const total = form.type === "amount" ? Number(form.amount) || 0 : giftTotal(form.lines, byID);

  const setLine = (index, patch) =>
    set({ lines: form.lines.map((line, i) => (i === index ? { ...line, ...patch } : line)) });

  const buildError = () => {
    if (!form.locationID) return "Choose the studio selling this gift.";
    if (form.type === "amount") {
      return /^\d+(\.\d{1,2})?$/.test(String(form.amount)) && total > 0
        ? ""
        : "Enter a gift amount above $0 with at most two decimals.";
    }
    if (!form.lines.length || form.lines.some((l) => !byID.has(l.serviceID))) return "Choose a service on every line.";
    if (form.lines.some((l) => !Number.isInteger(Number(l.quantity)) || Number(l.quantity) < 1)) {
      return "Quantities must be whole numbers of 1 or more.";
    }
    if (new Set(form.lines.map((l) => l.serviceID)).size !== form.lines.length) {
      return "The same service is listed twice. Change its quantity instead.";
    }
    const overDiscount = form.lines.some((l) => {
      const discount = Number(l.discountAmount) || 0;
      if (discount < 0) return true;
      if (l.discountType === "percentage") return discount > 100;
      return l.discountType === "fixed" && discount > Number(byID.get(l.serviceID).price) * Number(l.quantity);
    });
    if (overDiscount) return "A discount can't be more than the price of its line.";
    return total > 0 ? "" : "The gift total must be above $0.";
  };

  const next = () => {
    const problem = buildError();
    if (problem) return setError(problem);
    setError("");
    setStep(2);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!form.purchaserName.trim()) return setError("Enter the purchaser's name.");
    if (form.delivery === "email" && !/^\S+@\S+\.\S+$/.test(form.purchaserEmail.trim())) {
      return setError("Enter the purchaser's email, or choose Print.");
    }
    if (isStripeMethod(payMethod) && !stripeReady) return setError("This studio isn't connected to Stripe. Connect it in Settings → Integrations, or record it as cash or cheque.");
    if (payMethod === "terminal" && !form.readerID) return setError("Choose the card reader.");
    if (needsPayer(payMethod) && !form.payer) return setError("Choose the customer who is paying.");
    if (payMethod === "saved_card" && !form.savedCardID) return setError("Choose which saved card to charge.");
    if (payMethod === "wallet" && walletBalance != null && walletBalance < total) {
      return setError(`The wallet has ${money(walletBalance)}, short of the ${money(total)} gift.`);
    }
    if (payMethod === "link") {
      if (form.channel !== "sms" && !/^\S+@\S+\.\S+$/.test(form.purchaserEmail.trim())) return setError("Enter the purchaser's email to email the payment link.");
      if (form.channel !== "email" && !form.purchaserPhone.trim()) return setError("Enter the purchaser's phone number to text the payment link.");
    }
    // Opened inside the click, or the browser blocks it as a popup.
    const checkoutTab = payMethod === "card" || payMethod === "ach" ? openCheckoutTab() : null;
    setSaving(true);
    setError("");
    const res = await api.post("/api/gift-certificate", {
      requestKey: requestKey.current,
      locationID: form.locationID,
      type: form.type,
      services:
        form.type === "services"
          ? form.lines.map((l) => ({
              serviceID: l.serviceID,
              quantity: Number(l.quantity),
              discountType: Number(l.discountAmount) > 0 ? l.discountType : "none",
              discountAmount: Number(l.discountAmount) || 0,
            }))
          : undefined,
      amount: form.type === "amount" ? Number(form.amount) : undefined,
      expectedTotal: total,
      purchaser: { name: form.purchaserName, email: form.purchaserEmail, phoneNumber: form.purchaserPhone || undefined },
      recipientName: form.recipientName,
      message: form.message,
      delivery: form.delivery,
      payment: {
        method: payMethod,
        checkNumber: form.checkNumber,
        readerID: payMethod === "terminal" ? form.readerID || undefined : undefined,
        customerID: needsPayer(payMethod) ? form.payer?._id : undefined,
        savedCardID: payMethod === "saved_card" ? form.savedCardID : undefined,
        channel: payMethod === "link" ? form.channel : undefined,
      },
    });
    setSaving(false);
    if (!res.success) {
      closeCheckoutTab(checkoutTab);
      // A price changed under us: reload so the total shown is the current one.
      if (res.status === 409) {
        loadServices();
        setStep(1);
      }
      return setError(res.error || "Couldn't create the gift certificate.");
    }
    const url = res.data.certificate.payment?.checkoutUrl;
    if (url) navigateCheckoutTab(checkoutTab, url);
    else closeCheckoutTab(checkoutTab);
    setSold(res.data);
    setStep(3);
    if (res.data.certificate.status === "unclaimed") toast.success("Gift certificate created");
    onSold?.(res.data.certificate);
  };

  const certificate = sold?.certificate;

  return (
    <Sheet open={open} onClose={saving ? () => {} : onClose} width="560px">
      <SheetContent onClose={saving ? undefined : onClose} className="flex flex-col overflow-hidden p-0">
        <div className="shrink-0 border-b border-border bg-muted/30 px-5 pb-3 pt-5">
          <p className="flex items-center gap-2 text-[14px] font-bold text-foreground">
            <Gift className="h-4 w-4 text-brand" /> Gift certificate
          </p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {step === 1 ? "Step 1 of 2 · What would you like to give?" : step === 2 ? "Step 2 of 2 · Purchaser and payment" : isPaidGift(certificate) ? "Paid · waiting to be applied to an account" : "Payment"}
          </p>
        </div>

        {step === 1 && (
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div>
              <span className={labelClass}>Studio</span>
              <LocationSelector value={form.locationID} onChange={(v) => set({ locationID: v || "", lines: [emptyLine()], savedCardID: "" })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[["services", "Services"], ["amount", "Dollar amount"]].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={form.type === value}
                  onClick={() => set({ type: value })}
                  className={`h-9 rounded-lg border text-[12px] font-semibold transition-colors ${form.type === value ? "border-brand bg-brand/10 text-brand" : "border-border bg-background text-muted-foreground hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {form.type === "services" ? (
              <div className="space-y-2">
                {loadingServices && <p className="text-[12px] text-muted-foreground">Loading services…</p>}
                {!loadingServices && form.locationID && !catalog.length && (
                  <p className="text-[12px] text-muted-foreground">No priced services at this studio. Add a price under Settings → Setup, or give a dollar amount.</p>
                )}
                {form.lines.map((line, index) => (
                  <div key={index} className="space-y-2 rounded-xl border border-border bg-background p-3">
                    <div className="flex items-center gap-2">
                      <select aria-label="Service" className={`${field} min-w-0 flex-1`} value={line.serviceID} onChange={(e) => setLine(index, { serviceID: e.target.value })}>
                        <option value="">{form.locationID ? "Choose a service…" : "Choose a studio first"}</option>
                        {catalog.map((s) => (
                          <option key={s._id} value={s._id}>{s.serviceName} · {money(s.price)}</option>
                        ))}
                      </select>
                      <input aria-label="Quantity" type="number" min="1" step="1" className={`${field} !w-20`} value={line.quantity} onChange={(e) => setLine(index, { quantity: e.target.value })} />
                      <button
                        type="button"
                        aria-label="Remove service"
                        disabled={form.lines.length === 1}
                        onClick={() => set({ lines: form.lines.filter((_, i) => i !== index) })}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:text-destructive disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <select aria-label="Discount type" className={`${field} !w-36`} value={line.discountType} onChange={(e) => setLine(index, { discountType: e.target.value, discountAmount: "" })}>
                        <option value="none">No discount</option>
                        <option value="percentage">% off</option>
                        <option value="fixed">$ off</option>
                      </select>
                      {line.discountType !== "none" && (
                        <input aria-label="Discount" type="number" min="0" step="0.01" className={`${field} !w-24`} value={line.discountAmount} onChange={(e) => setLine(index, { discountAmount: e.target.value })} />
                      )}
                      <span className="ml-auto text-[13px] font-semibold tabular-nums">{money(lineTotal(byID.get(line.serviceID), line))}</span>
                    </div>
                  </div>
                ))}
                <button type="button" onClick={() => set({ lines: [...form.lines, emptyLine()] })} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand hover:underline">
                  <Plus className="h-3.5 w-3.5" /> Add service
                </button>
                <p className="text-[11px] text-muted-foreground">The recipient gets these services even if prices change later.</p>
              </div>
            ) : (
              <div>
                <label htmlFor="gift-amount" className={labelClass}>Gift amount ($)</label>
                <input id="gift-amount" type="number" min="1" step="0.01" className={field} value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
                <p className="mt-1 text-[11px] text-muted-foreground">Added to the recipient&apos;s wallet. Anything unspent stays there.</p>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <form id="gift-details" onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label><span className={labelClass}>Purchaser name</span><input className={field} value={form.purchaserName} onChange={(e) => set({ purchaserName: e.target.value })} autoComplete="off" /></label>
              <label><span className={labelClass}>Purchaser email</span><input type="email" className={field} value={form.purchaserEmail} onChange={(e) => set({ purchaserEmail: e.target.value })} autoComplete="off" /></label>
              {payMethod === "link" && form.channel !== "email" && (
                <label><span className={labelClass}>Purchaser phone</span><input type="tel" className={field} value={form.purchaserPhone} onChange={(e) => set({ purchaserPhone: e.target.value })} autoComplete="off" /></label>
              )}
              <div>
                <label htmlFor="gift-recipient" className={labelClass}>For (printed name, optional)</label>
                <RecipientField value={form.recipientName} onChange={(recipientName) => set({ recipientName })} />
              </div>
              <label>
                <span className={labelClass}>Delivery</span>
                <select className={field} value={form.delivery} onChange={(e) => set({ delivery: e.target.value })}>
                  <option value="email">Email the purchaser</option>
                  <option value="print">Print for the purchaser</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className={labelClass}>Gift message (optional)</span>
              <textarea rows={3} maxLength={500} className={`${field} h-auto py-2`} value={form.message} onChange={(e) => set({ message: e.target.value })} />
            </label>
            <div>
              <span className={labelClass}>Paid by</span>
              <PaymentMethodPicker
                methods={methods}
                value={payMethod}
                onChange={(method) => set({ method, savedCardID: "" })}
              />
              {needsPayer(payMethod) && (
                <PayerSearch
                  payer={form.payer}
                  onChange={(payer) =>
                    set({
                      payer,
                      savedCardID: "",
                      // The paying customer is usually the purchaser: fill what is still empty.
                      ...(payer && !form.purchaserName.trim() ? { purchaserName: payer.name || "" } : {}),
                      ...(payer && !form.purchaserEmail.trim() && payer.email ? { purchaserEmail: payer.email } : {}),
                    })
                  }
                />
              )}
              {payMethod === "saved_card" && form.payer && (
                <SavedCardField
                  method="saved_card"
                  locationID={form.locationID}
                  customerID={form.payer._id}
                  cardToken={form.savedCardID}
                  onCardChange={setSavedCard}
                  className="mt-2 text-[11px] text-muted-foreground"
                />
              )}
              {payMethod === "wallet" && form.payer && (
                <p className={`mt-2 text-[11px] ${walletBalance != null && walletBalance < total ? "text-destructive" : "text-muted-foreground"}`}>
                  {walletBalance == null ? "Loading wallet balance…" : `Wallet balance ${money(walletBalance)}${walletBalance < total ? `, short of the ${money(total)} gift.` : "."}`}
                </p>
              )}
              {payMethod === "link" && (
                <div className="mt-2 space-y-1">
                  <span className={labelClass}>Send the link by</span>
                  <SendLinkChannelPicker value={form.channel} onChange={(channel) => set({ channel })} />
                </div>
              )}
              <CheckNumberField method={payMethod} checkNumber={form.checkNumber} onChange={(checkNumber) => set({ checkNumber })} className="mt-2" />
              {payMethod === "terminal" && (
                readers === null ? (
                  <p className="mt-2 text-[11px] text-muted-foreground">Loading card readers…</p>
                ) : readers.length ? (
                  <select aria-label="Card reader" className={`${field} mt-2`} value={form.readerID} onChange={(e) => set({ readerID: e.target.value })}>
                    <option value="">Select a card reader…</option>
                    {readers.map((r) => <option key={r._id} value={r._id}>{r.label || r.readerId}</option>)}
                  </select>
                ) : (
                  <p className="mt-2 text-[11px] text-muted-foreground">No Stripe reader is paired for this studio. Pair one in Settings → Integrations.</p>
                )
              )}
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {payMethod === "link"
                  ? "The purchaser pays by card or bank account on a Stripe page. The certificate is created once they pay."
                  : payMethod === "ach"
                    ? "Paid from a US bank account on a Stripe page. Bank payments can take a few business days to clear; the certificate is created once they do."
                    : payMethod === "wallet"
                      ? "Taken from this customer's wallet credit."
                      : isStripeMethod(payMethod)
                        ? "Charged through this studio's Stripe account."
                        : "This records money you have already taken."}
              </p>
            </div>
            <p className="text-[11px] text-muted-foreground">No student account is needed, and the recipient is not notified.</p>
          </form>
        )}

        {step === 3 && certificate && (
          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {certificate.status === "pending_payment" && <PendingPayment certificate={certificate} onChange={paymentChanged} />}
            {certificate.status === "not_paid" && (
              <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-center">
                <p className="text-[13px] font-semibold text-destructive">The card was not charged</p>
                <p className="text-[12px] text-muted-foreground">No gift certificate was created.</p>
                <Button type="button" size="sm" variant="outline" onClick={retryPayment}>Try the payment again</Button>
              </div>
            )}
            {sold.email && !sold.email.sent && (
              <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-[12px] text-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                The sale is saved, but the email was not sent: {sold.email.error} Print it, or resend from Gift Certificates.
              </p>
            )}
            {sold.email?.sent && <p className="text-[12px] text-success">Certificate and receipt emailed to {certificate.purchaser.email}.</p>}
            {isPaidGift(certificate) && certificate.delivery === "email" && certificate.emailedAt && !sold.email && (
              <p className="text-[12px] text-success">Certificate and receipt emailed to {certificate.purchaser.email}.</p>
            )}
            {isPaidGift(certificate) && certificate.emailError && !sold.email && (
              <p className="text-[12px] text-warning">The email was not sent: {certificate.emailError}</p>
            )}
            {isPaidGift(certificate) && <GiftCertificateCard certificate={certificate} />}
          </div>
        )}

        <div className="shrink-0 space-y-2 border-t border-border bg-muted/20 px-5 py-3">
          {error && <p role="alert" className="text-[12px] text-destructive">{error}</p>}
          {step < 3 && (
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-muted-foreground">Gift total</span>
              <span className="text-[18px] font-bold tabular-nums" aria-live="polite">{money(total)}</span>
            </div>
          )}
          <div className="flex gap-2">
            {step === 1 && (
              <>
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="button" className="flex-1 bg-brand text-brand-foreground hover:bg-brand-dark" onClick={next}>Continue</Button>
              </>
            )}
            {step === 2 && (
              <>
                <Button type="button" variant="outline" disabled={saving} onClick={() => { setError(""); setStep(1); }}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button type="submit" form="gift-details" disabled={saving} className="flex-1 bg-brand text-brand-foreground hover:bg-brand-dark">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitLabel(payMethod, total)}
                </Button>
              </>
            )}
            {step === 3 && certificate && (
              <>
                {isPaidGift(certificate) && (
                  <Button type="button" variant="outline" onClick={() => window.open(`/gift-certificates/${certificate._id}/print`, "_blank", "noopener")}>
                    <Printer className="h-4 w-4" /> Print
                  </Button>
                )}
                <Link href="/gift-certificates" onClick={onClose} className="grid flex-1 place-items-center rounded-lg border border-border text-[12px] font-semibold hover:bg-muted/40">
                  All gift certificates
                </Link>
                <Button type="button" className="bg-brand text-brand-foreground hover:bg-brand-dark" onClick={onClose}>Done</Button>
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

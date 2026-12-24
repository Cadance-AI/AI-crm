"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import { isPaidGift } from "@/lib/gift-certificates";
import GiftCertificateCard from "./GiftCertificateCard";

const field =
  "h-9 w-full rounded-lg border border-border bg-background px-3 text-[12px] text-foreground outline-none focus:border-primary";
const labelClass = "mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground";

/**
 * Corrects the wording on a certificate, and sends it again if asked. The gift, the price,
 * the payment and the number stay as they were sold.
 * `onSaved(certificate, { emailed, emailError })` runs once the changes are stored, even if
 * the email then fails.
 */
export default function EditGiftDetails({ certificate, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: certificate.purchaser.name || "",
    email: certificate.purchaser.email || "",
    recipientName: certificate.recipientName || "",
    message: certificate.message || "",
  });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const paid = isPaidGift(certificate);

  const save = async (send) => {
    if (busy) return;
    if (!form.name.trim()) return setError("Enter the purchaser's name.");
    if (send && !form.email.trim()) return setError("Enter the purchaser's email to send it.");
    setBusy(send ? "send" : "save");
    setError("");
    const path = `/api/gift-certificate/${certificate._id}`;
    const saved = await api.patch(path, {
      purchaser: { name: form.name, email: form.email },
      recipientName: form.recipientName,
      message: form.message,
    });
    if (!saved.success) {
      setBusy("");
      return setError(saved.error || "Couldn't save the changes.");
    }
    const sent = send ? await api.post(`${path}/email`, {}) : null;
    setBusy("");
    onSaved(sent?.success ? sent.data.certificate : saved.data.certificate, {
      emailed: Boolean(sent?.success),
      emailError: sent && !sent.success ? sent.error || "The email could not be sent." : "",
    });
  };

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save(false); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className={labelClass}>Purchaser name</span><input className={field} maxLength={120} value={form.name} onChange={set("name")} /></label>
        <label><span className={labelClass}>Purchaser email</span><input type="email" className={field} maxLength={200} value={form.email} onChange={set("email")} /></label>
      </div>
      <label className="block"><span className={labelClass}>Who it&apos;s for</span><input className={field} maxLength={120} placeholder="Someone special" value={form.recipientName} onChange={set("recipientName")} /></label>
      <label className="block"><span className={labelClass}>Message</span><textarea rows={3} className={`${field} h-auto py-2`} maxLength={500} value={form.message} onChange={set("message")} /></label>
      <p className="text-[11px] text-muted-foreground">
        {paid
          ? "The gift, price, payment and certificate number don't change."
          : certificate.payment.method === "link"
            ? "Used on the certificate once it's paid. This doesn't resend the payment link."
            : "Used on the certificate once it's paid."}
      </p>
      {error && <p role="alert" className="text-[12px] text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {paid && (
          <Button type="button" size="sm" disabled={Boolean(busy)} className="bg-brand text-brand-foreground hover:bg-brand-dark" onClick={() => save(true)}>
            {busy === "send" ? "Sending…" : "Save & email purchaser"}
          </Button>
        )}
        <Button type="submit" size="sm" variant="outline" disabled={Boolean(busy)}>{busy === "save" ? "Saving…" : "Save"}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={Boolean(busy)} onClick={onCancel}>Cancel</Button>
      </div>
      <GiftCertificateCard certificate={{ ...certificate, purchaser: { name: form.name }, recipientName: form.recipientName.trim(), message: form.message.trim() }} />
    </form>
  );
}

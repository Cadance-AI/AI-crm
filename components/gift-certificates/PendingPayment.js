"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import { money } from "@/lib/gift-certificates";

const POLL_MS = 4000;

/**
 * A card sale waiting on Stripe. Polls the certificate, which the webhook updates; "Check
 * now" asks Stripe directly in case the webhook is late or missing.
 */
export default function PendingPayment({ certificate, onChange }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const method = certificate.payment.method;
  const channel = { email: "email", sms: "text", both: "email and text" }[certificate.payment.linkChannel] || "email";

  useEffect(() => {
    let stale = false;
    const timer = setInterval(async () => {
      const res = await api.get(`/api/gift-certificate/${certificate._id}`);
      if (!stale && res.success && res.data.certificate.status !== "pending_payment") onChange(res.data.certificate);
    }, POLL_MS);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [certificate._id, onChange]);

  const run = async (action) => {
    setBusy(action);
    setError("");
    const res = await api.post(`/api/gift-certificate/${certificate._id}/${action}`, {});
    setBusy("");
    if (!res.success) return setError(res.error || "Couldn't check this payment.");
    if (res.data.certificate.status !== "pending_payment") onChange(res.data.certificate);
    else setError("This payment has not been confirmed yet.");
  };

  return (
    <div className="space-y-3 rounded-xl border border-border bg-background p-4 text-center">
      <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand" />
      <p className="text-[13px] font-semibold">
        {method === "link" ? `Payment link sent for ${money(certificate.amount)}` : `Waiting for the ${money(certificate.amount)} ${method === "ach" ? "bank" : "card"} payment`}
      </p>
      <p className="text-[12px] text-muted-foreground">
        {method === "terminal"
          ? "Ask the buyer to tap or insert their card on the reader."
          : method === "link"
            ? `Sent to ${certificate.purchaser.name} by ${channel}. They pay by card or bank account; this page doesn't need to stay open.`
            : method === "saved_card"
              ? "The saved card is being charged."
              : method === "ach"
                ? "Complete it on the page that opened. Bank payments can take a few business days to clear."
                : "Complete it on the page that opened. This updates by itself."}{" "}
        The certificate is created once the payment is confirmed.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {certificate.payment.checkoutUrl && (
          <a href={certificate.payment.checkoutUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[12px] font-semibold hover:bg-muted/40">
            Open payment page <ExternalLink className="h-3 w-3" />
          </a>
        )}
        <Button type="button" size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => run("check-payment")}>Check now</Button>
        <button type="button" disabled={Boolean(busy)} onClick={() => run("cancel-payment")} className="text-[12px] font-medium text-destructive hover:underline disabled:opacity-50">
          {method === "link" ? "Cancel link" : "Cancel payment"}
        </button>
      </div>
      {error && <p role="alert" className="text-[12px] text-destructive">{error}</p>}
    </div>
  );
}

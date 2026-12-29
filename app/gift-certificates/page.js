"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Pencil, Plus, Printer, Search } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import ApplyGiftDialog from "@/components/gift-certificates/ApplyGiftDialog";
import EditGiftDetails from "@/components/gift-certificates/EditGiftDetails";
import GiftCertificateCard from "@/components/gift-certificates/GiftCertificateCard";
import SellGiftCertificateSheet from "@/components/gift-certificates/SellGiftCertificateSheet";
import api from "@/lib/api";
import { hasPermission } from "@/lib/permissions";
import PendingPayment from "@/components/gift-certificates/PendingPayment";
import { GIFT_STATUS, giftItems, isEditableGift, isPaidGift, methodLabel, money, refundOptions } from "@/lib/gift-certificates";

const PAGE_SIZE = 20;
const TABS = [["", "All"], ["unclaimed", "Unclaimed"], ["applied", "Applied"], ["voided", "Voided"], ["pending_payment", "Awaiting payment"]];
const date = (value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const accountHref = (customer) => `/settings/users-roles/customers/${customer._id}`;

function StatusPill({ status }) {
  const meta = GIFT_STATUS[status] || GIFT_STATUS.unclaimed;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}>{meta.label}</span>;
}

function CertificateDetail({ certificate, canWrite, canVoid, onClose, onApply, onChanged }) {
  const toast = useToast();
  const [voiding, setVoiding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState("");
  const [refundMethod, setRefundMethod] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setVoiding(false);
    setEditing(false);
    setReason("");
    setError("");
    // Back the way it was paid by default: the card, or the same cash/cheque/other.
    const options = certificate ? refundOptions(certificate) : [];
    const paidBy = certificate?.payment?.method;
    setRefundMethod(options.find((o) => o.value === paidBy)?.value || options[0]?.value || "cash");
  }, [certificate?._id]);

  if (!certificate) return null;

  const run = async (path, body, success) => {
    setBusy(true);
    setError("");
    const res = await api.post(`/api/gift-certificate/${certificate._id}/${path}`, body);
    setBusy(false);
    if (!res.success) return setError(res.error || "Something went wrong.");
    toast.success(success);
    setVoiding(false);
    onChanged(res.data.certificate);
  };

  const saved = (updated, { emailed, emailError }) => {
    setEditing(false);
    if (emailError) setError(`Your changes are saved, but the email wasn't sent: ${emailError}`);
    else toast.success(emailed ? "Changes saved and certificate emailed" : "Changes saved");
    onChanged(updated);
  };

  return (
    <Sheet open onClose={onClose} width="560px">
      <SheetContent onClose={onClose} className="flex flex-col overflow-hidden p-0">
        <div className="shrink-0 border-b border-border bg-muted/30 px-5 pb-3 pt-5">
          <p className="flex items-center gap-2 text-[14px] font-bold">{certificate.code} <StatusPill status={certificate.status} /></p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {isPaidGift(certificate) || certificate.status === "voided" ? "Sold" : "Started"} {date(certificate.createdAt)}{certificate.soldBy?.name ? ` by ${certificate.soldBy.name}` : ""}
          </p>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
            <dt className="text-muted-foreground">Purchaser</dt>
            <dd>{certificate.purchaser.name}{certificate.purchaser.email ? ` · ${certificate.purchaser.email}` : ""}</dd>
            <dt className="text-muted-foreground">{certificate.payment.paidAt ? "Paid" : "Amount"}</dt>
            <dd>{money(certificate.amount)} by {methodLabel(certificate.payment.method).toLowerCase()}{certificate.payment.checkNumber ? ` #${certificate.payment.checkNumber}` : ""}</dd>
            {certificate.status === "applied" && (
              <>
                <dt className="text-muted-foreground">Applied to</dt>
                <dd>
                  {certificate.appliedTo ? <Link className="font-semibold text-brand hover:underline" href={accountHref(certificate.appliedTo)}>{certificate.appliedTo.name}</Link> : "Deleted account"}
                  {" "}on {date(certificate.appliedAt)}
                </dd>
              </>
            )}
            {certificate.status === "voided" && (
              <>
                <dt className="text-muted-foreground">Voided</dt>
                <dd>{date(certificate.voidedAt)} · {certificate.voidReason} · refunded by {methodLabel(certificate.refundMethod).toLowerCase()}</dd>
              </>
            )}
            {certificate.emailError && certificate.status !== "voided" && (
              <>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="text-warning">Not sent: {certificate.emailError}</dd>
              </>
            )}
          </dl>
          {certificate.status === "pending_payment" && canWrite && <PendingPayment certificate={certificate} onChange={onChanged} />}
          {certificate.status === "not_paid" && (
            <p className="text-[12px] text-muted-foreground">It was never paid, so this is not a gift certificate.</p>
          )}
          {editing && isEditableGift(certificate)
            ? <EditGiftDetails certificate={certificate} onSaved={saved} onCancel={() => setEditing(false)} />
            : (isPaidGift(certificate) || certificate.status === "voided") && <GiftCertificateCard certificate={certificate} />}

          {voiding && (
            <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
              <p className="text-[12px] font-semibold text-destructive">Void this certificate?</p>
              <p className="text-[11px] text-destructive/90">It can no longer be used, and {money(certificate.amount)} is taken off your sales.{" "}
                {refundMethod === certificate.payment.method && certificate.payment.stripePaymentIntentId
                  ? certificate.payment.method === "ach" ? "The bank payment is refunded through Stripe now." : "The card is refunded through Stripe now."
                  : refundMethod === "wallet"
                    ? "It goes back to the wallet it was paid from now."
                    : "Return the money to the purchaser yourself."}</p>
              <input aria-label="Reason" className="h-9 w-full rounded-lg border border-border bg-background px-3 text-[12px]" placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
              <label className="flex items-center gap-2 text-[12px]">
                Refunded by
                <select className="h-8 rounded-lg border border-border bg-background px-2 text-[12px]" value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
                  {refundOptions(certificate).map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </label>
              <div className="flex gap-2">
                <Button type="button" variant="destructive" size="sm" disabled={busy || !reason.trim()} onClick={() => run("void", { reason, refundMethod }, "Certificate voided")}>Void certificate</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setVoiding(false)}>Keep it</Button>
              </div>
            </div>
          )}
          {error && <p role="alert" className="text-[12px] text-destructive">{error}</p>}
        </div>

        {/* Hidden while editing, so the old wording can't be printed or sent by mistake. */}
        {!(editing && isEditableGift(certificate)) && <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border bg-muted/20 px-5 py-3">
          {canWrite && isEditableGift(certificate) && !voiding && (
            <Button type="button" variant="outline" size="sm" onClick={() => { setError(""); setEditing(true); }}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          )}
          {isPaidGift(certificate) && (
            <Button type="button" variant="outline" size="sm" onClick={() => window.open(`/gift-certificates/${certificate._id}/print`, "_blank", "noopener")}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          )}
          {canWrite && isPaidGift(certificate) && certificate.purchaser.email && (
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => run("email", {}, "Certificate emailed")}>
              <Mail className="h-3.5 w-3.5" /> Email purchaser
            </Button>
          )}
          {canVoid && certificate.status === "unclaimed" && !voiding && (
            <button type="button" onClick={() => setVoiding(true)} className="text-[12px] font-medium text-destructive hover:underline">Void</button>
          )}
          {canWrite && certificate.status === "unclaimed" && (
            <Button type="button" size="sm" className="ml-auto bg-brand text-brand-foreground hover:bg-brand-dark" onClick={() => onApply(certificate)}>Apply to account</Button>
          )}
        </div>}
      </SheetContent>
    </Sheet>
  );
}

export default function GiftCertificatesPage() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selling, setSelling] = useState(false);
  const [open, setOpen] = useState(null);
  const [applying, setApplying] = useState(null);
  // Permissions live in the browser session, so read them after mount.
  const [can, setCan] = useState({ write: false, edit: false });

  useEffect(() => {
    setCan({ write: hasPermission("settings", "Billings", "write"), edit: hasPermission("settings", "Billings", "edit") });
  }, []);

  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page, limit: PAGE_SIZE });
    if (status) params.set("status", status);
    if (query) params.set("search", query);
    const res = await api.get(`/api/gift-certificate?${params}`);
    setLoading(false);
    if (!res.success) return setError(res.error || "Couldn't load gift certificates.");
    setError("");
    setRows(res.data || []);
    setTotal(res.pagination?.total || 0);
  }, [page, status, query]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = useCallback((certificate) => {
    setOpen((current) => (current ? certificate : current));
    load();
  }, [load]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <MainLayout title="Gift Certificates" subtitle="Sell a gift, then apply it to the recipient's account when they arrive.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-lg border border-border bg-background p-1">
            {TABS.map(([value, label]) => (
              <button key={label} type="button" aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); }}
                className={`rounded-md px-3 py-1 text-[12px] font-medium ${status === value ? "bg-brand/10 font-semibold text-brand" : "text-muted-foreground hover:text-foreground"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input aria-label="Search gift certificates" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or certificate number"
              className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-[12px] outline-none focus:border-primary" />
          </div>
          {can.write && (
            <Button type="button" onClick={() => setSelling(true)} className="bg-brand text-brand-foreground hover:bg-brand-dark">
              <Plus className="h-4 w-4" /> New gift certificate
            </Button>
          )}
        </div>

        {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {["Certificate", "Purchaser", "For", "Gift", "Paid", "Status", ""].map((h) => <TableHead key={h}>{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c._id} className="cursor-pointer" onClick={() => setOpen(c)}>
                  <TableCell className="whitespace-nowrap">
                    <button type="button" className="font-mono text-[12px] font-semibold text-brand hover:underline">{c.code}</button>
                    <span className="block text-[11px] text-muted-foreground">{date(c.createdAt)} · {c.locationID?.name}</span>
                  </TableCell>
                  <TableCell>{c.purchaser.name}</TableCell>
                  <TableCell>{c.recipientName || "—"}</TableCell>
                  <TableCell className="max-w-[220px]">{giftItems(c).join(", ")}</TableCell>
                  <TableCell className="tabular-nums">{money(c.amount)}</TableCell>
                  <TableCell>
                    <StatusPill status={c.status} />
                    {c.status === "applied" && <span className="block text-[11px] text-muted-foreground">to {c.appliedTo?.name || "deleted account"}</span>}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    {c.status === "unclaimed" && can.write && <Button type="button" size="sm" variant="outline" onClick={() => setApplying(c)}>Apply to account</Button>}
                    {c.status === "applied" && c.appliedTo && <Link href={accountHref(c.appliedTo)} className="text-[12px] font-semibold text-brand hover:underline">View account</Link>}
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-[13px] text-muted-foreground">
                    {loading ? "Loading…" : query || status ? "No gift certificates match." : "No gift certificates yet."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-end gap-2 text-[12px] text-muted-foreground">
            Page {page} of {pages}
            <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button type="button" size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </div>

      <CertificateDetail certificate={open} canWrite={can.write} canVoid={can.edit} onClose={() => setOpen(null)} onApply={setApplying} onChanged={changed} />
      <ApplyGiftDialog certificate={applying} onClose={() => setApplying(null)} onApplied={(c) => { setApplying(null); changed(c); }} />
      <SellGiftCertificateSheet open={selling} onClose={() => setSelling(false)} onSold={load} />
    </MainLayout>
  );
}

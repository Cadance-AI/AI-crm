'use client'

import { useCallback, useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
import api, { getApiBaseUrl } from '@/lib/api'
import { getEffectiveBranch, getToken } from '@/lib/auth'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { nameCaseClass } from '@/lib/displayName'
import { formatMoney } from './billingData'
import { TableSkeleton } from './BillingSkeletons'

const TYPE_LABELS = {
  subscription: 'Core subscription',
  kira: 'Kira add-on',
  overage: 'SMS usage',
  final_usage: 'Final usage',
  credit: 'Credit note',
  adjustment: 'Adjustment',
  credit_purchase: 'Credit purchase',
}

function formatDate(value, timeZone) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: timeZone || undefined }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
  }
}

function periodText(invoice) {
  if (!invoice.periodStart || !invoice.periodEnd) return '—'
  const zone = invoice.snapshot?.billingTimezone
  const end = new Date(new Date(invoice.periodEnd).getTime() - 1)
  return `${formatDate(invoice.periodStart, zone)} – ${formatDate(end, zone)}`
}

export async function downloadInvoicePdf(invoice, { fetchImpl = fetch, baseUrl = getApiBaseUrl(), token = getToken() } = {}) {
  const branch = getEffectiveBranch()
  const response = await fetchImpl(`${baseUrl}/api/organisation/cadance-invoices/${invoice._id}/pdf`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(branch ? { 'x-location-id': branch } : {}),
    },
    cache: 'no-store',
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.message || 'Unable to download invoice')
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${invoice.invoiceNumber}.pdf`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function amountDue(invoice) {
  return Number(invoice.amountDue ?? invoice.total ?? 0)
}

function paymentLabel(invoice) {
  if (invoice.paymentStatus === 'paid') return 'Paid'
  if (invoice.paymentStatus === 'not_applicable') return '—'
  if (Number(invoice.total) > 0 && amountDue(invoice) <= 0) return 'Credited'
  if (invoice.paymentBlocked === 'expired') return 'Expired'
  if (invoice.paymentBlocked === 'unavailable') return 'Unavailable'
  if (invoice.paymentStatus === 'failed') return 'Failed'
  return 'Unpaid'
}

function canPay(invoice, cardCheckout) {
  return Boolean(
    cardCheckout &&
    invoice.paymentStatus !== 'paid' &&
    invoice.paymentStatus !== 'not_applicable' &&
    !invoice.paymentBlocked &&
    amountDue(invoice) >= 0.5,
  )
}

export default function CadanceInvoices({ cardCheckout = false, onPaid }) {
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [payError, setPayError] = useState('')
  const [downloading, setDownloading] = useState(null)
  const [expanded, setExpanded] = useState(null)
  const [pendingPay, setPendingPay] = useState(null)
  const [paying, setPaying] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await api.get('/api/organisation/cadance-invoices?limit=100')
    if (res.success) {
      setInvoices(Array.isArray(res.data?.invoices) ? res.data.invoices : [])
      setError('')
    } else {
      setError(res.error || 'Unable to load invoices')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function onDownload(invoice) {
    setDownloading(invoice._id)
    setDownloadError('')
    try {
      await downloadInvoicePdf(invoice)
    } catch (err) {
      setDownloadError(err.message || 'Unable to download invoice')
    } finally {
      setDownloading(null)
    }
  }

  return (
    <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-[#516f90]" />
        <h2 className="text-lg font-semibold text-[#33475b]">Cadance invoices</h2>
      </div>
      <p className="mt-1 text-sm text-[#516f90]">
        Core and Kira are billed upfront for each location term. SMS overage is billed after each monthly usage cycle. Corrections appear as linked credit notes or adjustments. Trial periods are not invoiced.
      </p>

      {downloadError ? <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{downloadError}</p> : null}
      {payError ? <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{payError}</p> : null}

      {loading ? (
        <TableSkeleton label="Loading invoices" columns={9} />
      ) : error ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          <button type="button" onClick={load} className="text-sm font-medium text-[#0091ae] hover:underline">
            Try again
          </button>
        </div>
      ) : invoices.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-[#e5e8eb] p-5 text-sm text-[#516f90]">
          No Cadance invoices yet. Invoices are issued once a paid subscription starts.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-md border border-[#e5e8eb]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-[#e5e8eb] bg-[#f5f8fa] text-[#516f90]">
              <tr>
                <th className="px-3 py-2 font-medium">Invoice</th>
                <th className="px-3 py-2 font-medium">Issued</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Location</th>
                <th className="px-3 py-2 font-medium">Period</th>
                <th className="px-3 py-2 font-medium">Tax</th>
                <th className="px-3 py-2 text-right font-medium">Total</th>
                <th className="px-3 py-2 font-medium">Payment</th>
                <th className="px-3 py-2 text-right font-medium">PDF</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <InvoiceRows
                  key={invoice._id}
                  invoice={invoice}
                  expanded={expanded === invoice._id}
                  onToggle={() => setExpanded(expanded === invoice._id ? null : invoice._id)}
                  onDownload={() => onDownload(invoice)}
                  downloading={downloading === invoice._id}
                  cardCheckout={cardCheckout}
                  onPay={() => {
                    setPayError('')
                    setPendingPay(invoice)
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingPay)}
        title={pendingPay ? `Pay ${pendingPay.invoiceNumber}?` : 'Pay invoice?'}
        description={
          pendingPay
            ? `Sandbox card checkout will charge ${formatMoney(amountDue(pendingPay), { cents: true })} for this Cadance invoice.`
            : ''
        }
        warnings={[pendingPay?.type === 'credit_purchase'
          ? 'Credits are added only after payment succeeds. Cancelling checkout leaves the invoice unpaid.'
          : 'Cancelling checkout leaves the invoice unpaid.']}
        confirmLabel="Continue to payment"
        busyLabel="Opening checkout…"
        busy={paying}
        onConfirm={async () => {
          if (!pendingPay || paying) return
          setPaying(true)
          setPayError('')
          const res = await api.post(`/api/organisation/cadance-invoices/${pendingPay._id}/pay`, {})
          if (!res.success) {
            setPaying(false)
            setPendingPay(null)
            setPayError(res.error || res.message || 'Could not start checkout')
            return
          }
          if (res.data?.checkoutUrl) {
            window.location.assign(res.data.checkoutUrl)
            return
          }
          setPaying(false)
          setPendingPay(null)
          if (res.data?.paid) {
            await load()
            onPaid?.()
          }
        }}
        onCancel={() => {
          if (!paying) setPendingPay(null)
        }}
      />
    </section>
  )
}

function InvoiceRows({ invoice, expanded, onToggle, onDownload, downloading, cardCheckout, onPay }) {
  const zone = invoice.snapshot?.billingTimezone
  return (
    <>
      <tr className="border-b border-[#e5e8eb]">
        <td className="px-3 py-2.5">
          <button type="button" onClick={onToggle} className="font-medium text-[#0091ae] hover:underline" aria-expanded={expanded}>
            {invoice.invoiceNumber}
          </button>
          {invoice.relatedInvoiceNumber ? (
            <span className="block text-xs text-[#516f90]">For {invoice.relatedInvoiceNumber}</span>
          ) : null}
          {invoice.linkedDocuments?.length ? (
            <span className="block text-xs text-[#516f90]">
              {invoice.linkedDocuments.map((doc) => doc.invoiceNumber).join(', ')} linked
            </span>
          ) : null}
        </td>
        <td className="px-3 py-2.5 text-[#516f90]">{formatDate(invoice.issuedAt, zone)}</td>
        <td className="px-3 py-2.5 text-[#33475b]">{TYPE_LABELS[invoice.type] || invoice.type}</td>
        <td className={`px-3 py-2.5 text-[#33475b] ${nameCaseClass(invoice.locationName)}`}>{invoice.locationName || (invoice.type === 'overage' || invoice.type === 'final_usage' ? 'All locations' : '—')}</td>
        <td className="px-3 py-2.5 text-[#516f90]">{periodText(invoice)}</td>
        <td className="px-3 py-2.5 text-[#33475b]">{formatMoney(invoice.tax || 0, { cents: true })}</td>
        <td className={`px-3 py-2.5 text-right font-medium ${invoice.total < 0 ? 'text-emerald-700' : 'text-[#33475b]'}`}>
          {formatMoney(invoice.total, { cents: true })}
          {invoice.paymentStatus !== 'paid' && amountDue(invoice) > 0 && amountDue(invoice) < Number(invoice.total) ? (
            <span className="block text-xs font-normal text-[#516f90]">Due {formatMoney(amountDue(invoice), { cents: true })}</span>
          ) : null}
        </td>
        <td className="px-3 py-2.5 text-[#33475b]">
          <span>{paymentLabel(invoice)}</span>
          {canPay(invoice, cardCheckout) ? (
            <button
              type="button"
              onClick={onPay}
              className="ml-2 text-xs font-medium text-[#0091ae] hover:underline"
            >
              Pay
            </button>
          ) : null}
        </td>
        <td className="px-3 py-2.5 text-right">
          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            aria-label={`Download ${invoice.invoiceNumber}`}
            className="inline-flex items-center gap-1 rounded-md border border-[#cbd6e2] px-2.5 py-1 text-xs font-medium text-[#33475b] hover:bg-[#f5f8fa] disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Preparing…' : 'Download'}
          </button>
        </td>
      </tr>
      {expanded ? (
        <tr className="border-b border-[#e5e8eb] bg-[#f9fbfc]">
          <td colSpan={9} className="px-3 py-3">
            <ul className="divide-y divide-[#eaf0f6]">
              {(invoice.lineItems || []).map((line, index) => (
                <li key={`${line.code}-${index}`} className="flex justify-between gap-3 py-1.5 text-sm">
                  <span className="text-[#33475b]">{line.description}</span>
                  <span className="font-medium text-[#33475b]">{formatMoney(line.amount, { cents: true })}</span>
                </li>
              ))}
              <li className="flex justify-between gap-3 py-1.5 text-sm text-[#516f90]">
                <span>Tax ({Number(invoice.taxRate || 0)}%)</span>
                <span>{formatMoney(invoice.tax || 0, { cents: true })}</span>
              </li>
            </ul>
            {invoice.reason ? <p className="mt-2 text-xs text-[#516f90]">Reason: {invoice.reason}</p> : null}
          </td>
        </tr>
      ) : null}
    </>
  )
}

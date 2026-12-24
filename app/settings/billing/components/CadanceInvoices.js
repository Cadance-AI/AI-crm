'use client'

import { useCallback, useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
import api, { getApiBaseUrl } from '@/lib/api'
import { getEffectiveBranch, getToken } from '@/lib/auth'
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

export default function CadanceInvoices() {
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [downloading, setDownloading] = useState(null)
  const [expanded, setExpanded] = useState(null)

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

      {loading ? (
        <TableSkeleton label="Loading invoices" columns={7} />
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
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function InvoiceRows({ invoice, expanded, onToggle, onDownload, downloading }) {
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
        <td className="px-3 py-2.5 capitalize text-[#33475b]">{invoice.locationName || (invoice.type === 'overage' || invoice.type === 'final_usage' ? 'All locations' : '—')}</td>
        <td className="px-3 py-2.5 text-[#516f90]">{periodText(invoice)}</td>
        <td className="px-3 py-2.5 text-[#33475b]">{formatMoney(invoice.tax || 0, { cents: true })}</td>
        <td className={`px-3 py-2.5 text-right font-medium ${invoice.total < 0 ? 'text-emerald-700' : 'text-[#33475b]'}`}>
          {formatMoney(invoice.total, { cents: true })}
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
          <td colSpan={8} className="px-3 py-3">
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

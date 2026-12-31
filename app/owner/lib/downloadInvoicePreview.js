'use client'

import { formatMoney } from '@/app/settings/billing/components/billingData'
import { displayName as titleCase, displayRegion } from '@/lib/displayName'
import { DEFAULT_BILLING_DETAILS } from './ownerBillingDetails'

function money(amount) {
  return formatMoney(amount ?? 0, { cents: true })
}

function safeFilePart(value) {
  return String(value || 'studio')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
}

function escapePdf(text) {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function text(x, y, value, { bold = false, size = 11 } = {}) {
  return `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${escapePdf(value)}) Tj ET`
}

function buildPdf(ops) {
  const content = ops.join('\n')
  const contentBytes = new TextEncoder().encode(content)
  const objects = []
  const add = (body) => {
    objects.push(body)
    return objects.length
  }

  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  const fontBold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')
  const contentId = add(`<< /Length ${contentBytes.length} >>\nstream\n${content}\nendstream`)
  const page = add('<< /Type /Page /Parent 0 0 R /MediaBox [0 0 612 792] /Contents 0 0 R /Resources << /Font << >> >> >>')
  const pages = add(`<< /Type /Pages /Kids [${page} 0 R] /Count 1 >>`)
  objects[page - 1] =
    `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${font} 0 R /F2 ${fontBold} 0 R >> >> >>`
  const catalog = add(`<< /Type /Catalog /Pages ${pages} 0 R >>`)

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`
  }
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += '0000000000 65535 f \n'
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`
  return pdf
}

/**
 * Professional Cadance Billing V1 invoice-preview PDF.
 * Preview only — not a sent or paid invoice.
 */
export function downloadInvoicePreview(studio, billingDetails) {
  const invoice = studio?.invoicePreview || { lines: [], total: 0 }
  const billing = { ...DEFAULT_BILLING_DETAILS, ...(billingDetails || {}) }
  const issued = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const studioName = titleCase(studio?.name) || 'Studio'

  const ops = []
  ops.push('0.659 0.082 0.373 rg', '0 782 612 10 re f', '0 0 0 rg')

  let y = 748
  ops.push(text(48, y, 'Cadance AI', { bold: true, size: 16 }))
  ops.push(text(48, y - 14, 'Studio Intelligence | Billing V1', { size: 9 }))
  ops.push(text(48, y - 42, `Preview: Cadance cycle for ${studioName}`.slice(0, 70), { bold: true, size: 14 }))
  ops.push(text(48, y - 58, `Generated ${issued}  |  Preview - Not charged`, { size: 9 }))
  ops.push(text(420, y - 42, `Status: ${studio?.subscription?.status || '-'}`, { size: 10 }))

  y = 650
  // Left column bill-to
  ops.push(text(48, y, 'Bill to', { bold: true, size: 10 }))
  y -= 16
  ops.push(text(48, y, studioName, { bold: true, size: 11 }))
  y -= 14
  if (studio?.email) {
    ops.push(text(48, y, String(studio.email), { size: 9 }))
    y -= 12
  }
  if (studio?.phone) {
    ops.push(text(48, y, String(studio.phone), { size: 9 }))
    y -= 12
  }
  const place = [titleCase(studio?.address), titleCase(studio?.city), displayRegion(studio?.state), displayRegion(studio?.country)]
    .filter(Boolean)
    .join(', ')
  if (place) {
    ops.push(text(48, y, place.slice(0, 55), { size: 9 }))
    y -= 12
  }
  y -= 6
  ops.push(text(48, y, `Locations billed: ${studio?.locationCount ?? 0}`, { size: 9 }))
  y -= 12
  ops.push(text(48, y, `Kira: ${studio?.subscription?.kiraEnabled ? 'On' : 'Off'}`, { size: 9 }))
  y -= 12
  ops.push(text(48, y, `SMS allowance: ${(studio?.smsAllowance ?? 0).toLocaleString()}`, { size: 9 }))

  // Right column charges box
  let ry = 650
  ops.push(text(320, ry, 'Charges', { bold: true, size: 10 }))
  ry -= 18
  const lines = invoice.lines?.length
    ? invoice.lines
    : [{ id: 'empty', label: 'No charges in this preview', amount: 0 }]
  for (const line of lines) {
    ops.push(text(320, ry, String(line.label || 'Line').slice(0, 36), { size: 9 }))
    ops.push(text(520, ry, money(line.amount), { bold: true, size: 9 }))
    ry -= 14
  }
  ry -= 4
  ops.push('0.93 0.91 0.94 rg', `320 ${ry - 6} 244 22 re f`, '0 0 0 rg')
  ops.push(text(328, ry + 2, 'Estimated total', { bold: true, size: 10 }))
  ops.push(text(520, ry + 2, money(invoice.total), { bold: true, size: 10 }))

  // Payment + billing details
  y = Math.min(y, ry) - 36
  ops.push('0.90 0.88 0.91 RG', `48 ${y + 12} 516 0.7 re S`)
  ops.push(text(48, y, 'Payment', { bold: true, size: 10 }))
  y -= 14
  ops.push(text(48, y, studio?.cardCheckout ? 'Preview only - no payment collected for this preview.' : 'Checkout off - no payment collected for this preview.', { size: 9 }))
  y -= 12
  ops.push(text(48, y, `Total paid: ${money(0)}`, { size: 9 }))

  y -= 22
  ops.push(text(48, y, 'Billing details (issuer)', { bold: true, size: 10 }))
  y -= 14
  ops.push(text(48, y, billing.companyName || 'Cadance AI', { bold: true, size: 9 }))
  y -= 12
  if (billing.department) {
    ops.push(text(48, y, billing.department, { size: 9 }))
    y -= 12
  }
  if (billing.address) {
    for (const chunk of String(billing.address).split(/\n/).slice(0, 3)) {
      ops.push(text(48, y, chunk.slice(0, 85), { size: 9 }))
      y -= 12
    }
  }
  if (billing.taxId) {
    ops.push(text(48, y, `Tax ID: ${billing.taxId}`, { size: 9 }))
    y -= 12
  }

  y -= 16
  ops.push(text(48, y, 'Voice charge in V1: $0. Lesson payments are billed separately.', { size: 8 }))
  y -= 11
  ops.push(text(48, y, 'This file is a Cadance owner preview. Nothing has been charged.', { size: 8 }))

  const pdf = buildPdf(ops)
  const blob = new Blob([pdf], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `cadance-invoice-preview-${safeFilePart(studio?.name)}-${new Date()
    .toISOString()
    .slice(0, 10)}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

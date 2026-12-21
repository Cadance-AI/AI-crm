import assert from 'node:assert/strict'
import test from 'node:test'
import {
  collapseConvertedInboxDuplicates,
  linkedCustomerIdForConversation,
} from '../inbox-merge-converted.js'

function row({
  id,
  type = 'Lead',
  stage = '',
  convertedCustomerID = null,
  leadSourceID = null,
  timestamp = '2026-09-01T12:00:00.000Z',
  lastMessage = 'hi',
  email = 'a@example.com',
} = {}) {
  return {
    id: `lead-${id}`,
    contact: {
      id,
      name: 'Juana',
      type,
      stage,
      email,
      phoneNumber: '5551234567',
      convertedCustomerID,
      leadSourceID,
    },
    lastMessage,
    timestamp,
    unread: 0,
    channel: type === 'Customer' ? 'Email' : 'SMS',
  }
}

test('converted lead + customer pair collapses to one lead row', () => {
  const leadId = 'aaaaaaaaaaaaaaaaaaaaaaaa'
  const customerId = 'bbbbbbbbbbbbbbbbbbbbbbbb'
  const list = collapseConvertedInboxDuplicates([
    row({
      id: leadId,
      type: 'Customer',
      stage: 'converted',
      convertedCustomerID: customerId,
      timestamp: '2026-09-01T10:00:00.000Z',
      lastMessage: 'payment link',
    }),
    row({
      id: customerId,
      type: 'Customer',
      stage: 'converted',
      leadSourceID: leadId,
      convertedCustomerID: customerId,
      timestamp: '2026-09-02T10:00:00.000Z',
      lastMessage: 'class reminder',
    }),
  ])

  assert.equal(list.length, 1)
  assert.equal(list[0].contact.id, leadId)
  assert.equal(list[0].contact.linkedCustomerID, customerId)
  assert.equal(list[0].lastMessage, 'class reminder')
  assert.equal(list[0].timestamp, '2026-09-02T10:00:00.000Z')
  assert.equal(linkedCustomerIdForConversation(list[0]), customerId)
})

test('unrelated contacts that share an email stay as two rows', () => {
  const list = collapseConvertedInboxDuplicates([
    row({ id: 'aaaaaaaaaaaaaaaaaaaaaaaa', email: 'same@example.com' }),
    row({
      id: 'bbbbbbbbbbbbbbbbbbbbbbbb',
      type: 'Customer',
      stage: 'converted',
      convertedCustomerID: 'bbbbbbbbbbbbbbbbbbbbbbbb',
      email: 'same@example.com',
    }),
  ])
  assert.equal(list.length, 2)
})

test('customer-only thread with no lead row stays visible', () => {
  const customerId = 'bbbbbbbbbbbbbbbbbbbbbbbb'
  const list = collapseConvertedInboxDuplicates([
    row({
      id: customerId,
      type: 'Customer',
      stage: 'converted',
      leadSourceID: 'aaaaaaaaaaaaaaaaaaaaaaaa',
      convertedCustomerID: customerId,
      lastMessage: 'reminder only',
    }),
  ])
  assert.equal(list.length, 1)
  assert.equal(list[0].contact.id, customerId)
})

test('pending_payment provisional customer is not collapsed into the lead', () => {
  const leadId = 'aaaaaaaaaaaaaaaaaaaaaaaa'
  const provisionalId = 'cccccccccccccccccccccccc'
  const list = collapseConvertedInboxDuplicates([
    row({
      id: leadId,
      type: 'Lead',
      stage: 'pending_payment',
      convertedCustomerID: provisionalId,
    }),
    row({
      id: provisionalId,
      type: 'Lead',
      stage: 'pending_payment',
      // even if a leadSourceID leaked through, unpaid must not collapse
      leadSourceID: leadId,
    }),
  ])
  assert.equal(list.length, 2)
})

test('collapse via leadSourceID when lead is already converted (even if convertedCustomerID missing on row)', () => {
  const leadId = 'aaaaaaaaaaaaaaaaaaaaaaaa'
  const customerId = 'bbbbbbbbbbbbbbbbbbbbbbbb'
  const list = collapseConvertedInboxDuplicates([
    row({ id: leadId, type: 'Customer', stage: 'converted' }),
    row({
      id: customerId,
      type: 'Customer',
      stage: 'converted',
      leadSourceID: leadId,
      convertedCustomerID: customerId,
    }),
  ])
  assert.equal(list.length, 1)
  assert.equal(list[0].contact.id, leadId)
  assert.equal(list[0].contact.linkedCustomerID, customerId)
  // Must not invent a convertedCustomerID that the lead row did not already have.
  assert.equal(list[0].contact.convertedCustomerID, null)
})

test('engaged lead linked to a customer by leadSourceID collapses to the lead row', () => {
  const leadId = 'aaaaaaaaaaaaaaaaaaaaaaaa'
  const customerId = 'bbbbbbbbbbbbbbbbbbbbbbbb'
  const list = collapseConvertedInboxDuplicates([
    row({ id: leadId, type: 'Lead', stage: 'engaged' }),
    row({
      id: customerId,
      type: 'Customer',
      stage: 'converted',
      leadSourceID: leadId,
      convertedCustomerID: customerId,
    }),
  ])
  assert.equal(list.length, 1)
  assert.equal(list[0].contact.id, leadId)
  assert.equal(list[0].contact.type, 'Lead')
  assert.equal(list[0].contact.linkedCustomerID, customerId)
  assert.equal(list[0].contact.convertedCustomerID, null)
  assert.equal(linkedCustomerIdForConversation(list[0]), customerId)
})

test('Lesley Mazzotta: human intervention lead and linked customer collapse to the lead row', () => {
  const leadId = '6ad8117ffa63328479e29d54'
  const customerId = '6ad8f27bfb3768474b10e9ff'
  const list = collapseConvertedInboxDuplicates([
    row({
      id: leadId,
      type: 'Lead',
      stage: 'human intervention',
      timestamp: '2026-12-18T17:17:47.183Z',
      lastMessage: 'Liked “Great! All set!”',
    }),
    row({
      id: customerId,
      type: 'Customer',
      stage: 'converted',
      leadSourceID: leadId,
      convertedCustomerID: customerId,
      timestamp: '2026-12-16T22:08:06.009Z',
      lastMessage: 'Hi Lesley, I hope you are well!',
    }),
  ])
  assert.equal(list.length, 1)
  assert.equal(list[0].contact.id, leadId)
  assert.equal(list[0].contact.type, 'Lead')
  assert.equal(list[0].lastMessage, 'Liked “Great! All set!”')
  assert.equal(linkedCustomerIdForConversation(list[0]), customerId)
  assert.equal(list[0].contact.convertedCustomerID, null)
})

test('William Belcher: cold lead that names its customer collapses to the lead row', () => {
  const leadId = '6ad0f37f7e5ae1ae16cd2576'
  const customerId = '6ad0f60b7e5ae1ae16cd25b1'
  const list = collapseConvertedInboxDuplicates([
    row({
      id: leadId,
      type: 'Lead',
      stage: 'cold',
      convertedCustomerID: customerId,
      timestamp: '2026-12-03T23:51:07.538Z',
      lastMessage: 'Hi William! Your dance lesson is confirmed',
    }),
    row({
      id: customerId,
      type: 'Customer',
      stage: 'converted',
      leadSourceID: leadId,
      convertedCustomerID: customerId,
      timestamp: '2026-11-18T23:00:01.575Z',
      lastMessage: 'reminder',
    }),
  ])
  assert.equal(list.length, 1)
  assert.equal(list[0].contact.id, leadId)
  assert.equal(list[0].contact.linkedCustomerID, customerId)
  assert.equal(linkedCustomerIdForConversation(list[0]), customerId)
})

test('pending_payment lead linked from a paid-looking customer stays separate when the customer is pending', () => {
  const leadId = 'aaaaaaaaaaaaaaaaaaaaaaaa'
  const provisionalId = 'cccccccccccccccccccccccc'
  const list = collapseConvertedInboxDuplicates([
    row({ id: leadId, type: 'Lead', stage: 'engaged', convertedCustomerID: provisionalId }),
    row({
      id: provisionalId,
      type: 'Customer',
      stage: 'pending_payment',
      leadSourceID: leadId,
      convertedCustomerID: provisionalId,
    }),
  ])
  assert.equal(list.length, 2)
})

test('household member chat does not collapse or drop the account holder customer row', () => {
  const customerId = '6afa9babe9a4b64f259e1d10'
  const customerRow = row({
    id: customerId,
    name: 'Cathy Lawrence',
    type: 'Customer',
    stage: 'converted',
    convertedCustomerID: customerId,
    timestamp: '2026-12-02T20:42:10.527Z',
  })
  const memberRow = {
    id: 'sms-17134466984',
    contact: {
      id: null,
      name: 'Ken Lawrence',
      type: 'Customer',
      stage: 'converted',
      phoneNumber: '+17134466984',
      convertedCustomerID: customerId,
      leadSourceID: null,
      memberOf: { id: customerId, name: 'Cathy Lawrence', relationship: 'Husband' },
    },
    lastMessage: 'Hi Ken and Cathy!',
    timestamp: '2026-11-23T20:46:01.620Z',
  }

  const list = collapseConvertedInboxDuplicates([customerRow, memberRow])
  assert.equal(list.length, 2)
  assert.ok(list.some((c) => c.id === `lead-${customerId}`))
  assert.ok(list.some((c) => c.id === 'sms-17134466984'))
  assert.equal(linkedCustomerIdForConversation(memberRow), null)
})

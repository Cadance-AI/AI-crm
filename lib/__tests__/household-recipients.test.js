import { describe, expect, it } from 'vitest'
import {
  annotateMemberMessages,
  last10,
  memberForNumber,
  memberLabel,
  pickRecipient,
  recipientOptions,
  messagesForRecipient,
} from '../household-recipients'
import { expandHouseholdMembers } from '../inbox-contact-search'

// The reported account: Alyssa Gomez (+1 404 368 3733) with her fiancé Max Higgins (+1 404 480 3123).
const ALYSSA = {
  name: 'Alyssa Gomez',
  phoneNumber: '+14043683733',
  email: 'alyssa@example.test',
  members: [{ _id: 'm1', name: 'Max Higgins', relationship: 'Fiancé', phoneNumber: '+14044803123', email: 'max@example.test' }],
}

describe('recipientOptions', () => {
  it('offers the account holder, the member, and both, for texts', () => {
    const opts = recipientOptions(ALYSSA, 'SMS')
    expect(opts.map((o) => o.label)).toEqual([
      'Alyssa Gomez',
      'Max Higgins (Fiancé)',
      'Alyssa Gomez and Max Higgins (Fiancé) (both)',
    ])
    expect(opts[0].isMember).toBe(false)
    expect(opts[1]).toMatchObject({ key: 'm1', phoneNumber: '+14044803123', isMember: true })
    expect(opts[2]).toMatchObject({ isBoth: true })
    expect(opts[2].recipients.map((r) => r.phoneNumber)).toEqual(['+14043683733', '+14044803123'])
    expect(recipientOptions(ALYSSA, 'Call')).toHaveLength(2)
  })

  it('only lists people who can be reached on the channel', () => {
    const noEmailMember = { ...ALYSSA, members: [{ _id: 'm1', name: 'Max', phoneNumber: '+14044803123' }] }
    expect(recipientOptions(noEmailMember, 'Email').map((o) => o.key)).toEqual(['self'])
    const noPhoneMember = { ...ALYSSA, members: [{ _id: 'm1', name: 'Max', email: 'max@example.test' }] }
    expect(recipientOptions(noPhoneMember, 'SMS').map((o) => o.key)).toEqual(['self'])
    expect(recipientOptions(noPhoneMember, 'Email').map((o) => o.key)).toEqual(['self', 'm1', 'both-m1'])
  })

  it('is just the holder when there are no members, and handles nothing', () => {
    expect(recipientOptions({ ...ALYSSA, members: [] }, 'SMS')).toHaveLength(1)
    expect(recipientOptions(null)).toEqual([])
  })
})

describe('pickRecipient', () => {
  it('falls back to the account holder for an unknown key', () => {
    const opts = recipientOptions(ALYSSA, 'SMS')
    expect(pickRecipient(opts, 'm1').name).toBe('Max Higgins')
    expect(pickRecipient(opts, 'gone').key).toBe('self')
    expect(pickRecipient([], 'x')).toBeNull()
  })
})

describe('memberForNumber / memberLabel', () => {
  it('finds the member by number whatever the formatting', () => {
    expect(memberForNumber(ALYSSA, '+14044803123').name).toBe('Max Higgins')
    expect(memberForNumber(ALYSSA, '(404) 480-3123').name).toBe('Max Higgins')
    expect(memberForNumber(ALYSSA, '14044803123').name).toBe('Max Higgins')
  })
  it('never treats the account holder\'s own number as a member', () => {
    expect(memberForNumber(ALYSSA, '+14043683733')).toBeNull()
    expect(memberForNumber(ALYSSA, '+19998887777')).toBeNull()
    expect(memberForNumber(ALYSSA, '')).toBeNull()
  })
  it('labels with the relationship when there is one', () => {
    expect(memberLabel({ name: 'Max Higgins', relationship: 'Fiancé' })).toBe('Max Higgins (Fiancé)')
    expect(memberLabel({ name: 'Max' })).toBe('Max')
    expect(last10('+1 (404) 480-3123')).toBe('4044803123')
  })
})

describe('annotateMemberMessages', () => {
  const thread = [
    { id: '1', channel: 'SMS', direction: 'outbound', sender: 'You', to: '+14044803123', from: '+12125550100' },
    { id: '2', channel: 'SMS', direction: 'inbound', sender: 'Alyssa Gomez', from: '+14044803123', to: '+12125550100' },
    { id: '3', channel: 'SMS', direction: 'inbound', sender: 'Alyssa Gomez', from: '+14043683733', to: '+12125550100' },
    { id: '4', channel: 'Email', direction: 'inbound', sender: 'Alyssa Gomez' },
  ]

  it('labels a reply from the member as the member\'s, not the account holder\'s (the reported bug)', () => {
    const out = annotateMemberMessages(thread, ALYSSA)
    expect(out[1]).toMatchObject({ sender: 'Max Higgins', counterpart: 'Max Higgins (Fiancé)' })
  })

  it('marks texts sent TO the member, keeping "You" as the sender', () => {
    const out = annotateMemberMessages(thread, ALYSSA)
    expect(out[0]).toMatchObject({ sender: 'You', counterpart: 'Max Higgins (Fiancé)' })
  })

  it('leaves the account holder\'s own messages and non-SMS rows alone', () => {
    const out = annotateMemberMessages(thread, ALYSSA)
    expect(out[2]).toEqual(thread[2])
    expect(out[3]).toEqual(thread[3])
  })

  it('returns the same array when there are no members', () => {
    expect(annotateMemberMessages(thread, { ...ALYSSA, members: [] })).toBe(thread)
  })
})

describe('messagesForRecipient', () => {
  const melissa = {
    name: 'Melissa Ocean',
    phoneNumber: '+17024964441',
    members: [{ _id: 'p1', name: 'Tina and JoJo', relationship: 'Partner', phoneNumber: '+17029011081' }],
  }
  const thread = [
    { id: 'holder', channel: 'SMS', direction: 'outbound', content: 'Hi Melissa, here are your lessons', to: '+17024964441', from: '+15855802290' },
    { id: 'partner', channel: 'SMS', direction: 'outbound', content: "Hi Tina and Jojo, here are Melissa's upcoming lessons", to: '+17029011081', from: '+15855802290' },
    { id: 'reply', channel: 'SMS', direction: 'inbound', content: 'Reacted', from: '+17024964441', to: '+15855802290' },
  ]
  const options = recipientOptions(melissa, 'SMS')

  it("keeps the partner's text out of the account holder's messages", () => {
    const visible = messagesForRecipient(thread, melissa, pickRecipient(options, 'self'))
    expect(visible.map((m) => m.id)).toEqual(['holder', 'reply'])
  })

  it("shows the partner's messages when the partner is selected", () => {
    const visible = messagesForRecipient(thread, melissa, pickRecipient(options, 'p1'))
    expect(visible.map((m) => m.id)).toEqual(['partner'])
  })

  it('shows both people when both are selected', () => {
    const visible = messagesForRecipient(thread, melissa, pickRecipient(options, 'both-p1'))
    expect(visible.map((m) => m.id)).toEqual(['holder', 'partner', 'reply'])
  })

  it("leaves a partner's own chat unchanged", () => {
    const own = { ...melissa, memberOf: { id: 'c1', name: 'Melissa Ocean', relationship: 'Partner' } }
    expect(messagesForRecipient(thread, own, pickRecipient(options, 'self')).map((m) => m.id)).toEqual([
      'holder',
      'partner',
      'reply',
    ])
  })
})

describe('expandHouseholdMembers', () => {
  const melissa = {
    _id: 'cust-1',
    name: 'Melissa Ocean',
    phoneNumber: '+17024964441',
    type: 'Customer',
    members: [{ _id: 'p1', name: 'Tina and JoJo', relationship: 'Partner', phoneNumber: '+17029011081' }],
  }

  it('offers Tina and JoJo with their own number when searching for Tina', () => {
    const results = expandHouseholdMembers([melissa], 'Tina')
    const partner = results.find((row) => row.isHouseholdMember)
    expect(partner).toMatchObject({
      name: 'Tina and JoJo',
      phoneNumber: '+17029011081',
      memberLabel: 'Partner of Melissa Ocean',
    })
    expect(results.some((row) => row.name === 'Melissa Ocean' && !row.isHouseholdMember)).toBe(true)
  })

  it('does not add the partner when the search only matches the account holder', () => {
    const results = expandHouseholdMembers([melissa], 'Melissa')
    expect(results.some((row) => row.isHouseholdMember)).toBe(false)
  })
})

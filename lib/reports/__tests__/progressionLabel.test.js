import { describe, it, expect } from 'vitest'
import { untaughtLabel } from '@/components/reports/intro-journey/format'

const step = (privates, teacher = 'Earl') => ({
  teachers: teacher ? [{ teacherName: teacher, lessons: 0 }] : [],
  lessonsRemaining: { byType: [{ type: 'private', ...privates }, { type: 'group', completed: 0, scheduled: 0 }] },
})

describe('untaughtLabel', () => {
  it('says how many lessons are booked when none is completed', () => {
    expect(untaughtLabel(step({ completed: 0, scheduled: 5 }))).toBe('No completed lessons yet · 5 scheduled · assigned to Earl')
  })
  it('says nothing is scheduled when nothing is booked', () => {
    expect(untaughtLabel(step({ completed: 0, scheduled: 0 }))).toBe('No lessons scheduled yet · assigned to Earl')
  })
  it('does not claim "no completed lessons" when sessions were used without a teacher', () => {
    expect(untaughtLabel(step({ completed: 2, scheduled: 1 }))).toBe('1 scheduled · assigned to Earl')
    expect(untaughtLabel(step({ completed: 2, scheduled: 0 }))).toBe('Assigned to Earl')
  })
  it('copes with no teacher and no lesson counts', () => {
    expect(untaughtLabel({ teachers: [], lessonsRemaining: null })).toBe('No lessons scheduled yet')
  })
})

'use client'

import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { ReportTableShell, reportTableHeadClass, reportTableCellClass } from '@/components/reports/ReportTableShell'
import SearchableSelect from '@/components/ui/searchable-select'
import { cn } from '@/lib/utils'
import { money, studioDay, daysLabel, pctLabel, untaughtLabel } from './format'

function SummaryLine({ summary }) {
  const items = [
    { label: 'Students', value: summary.students ?? 0 },
    { label: 'Moved on to a program', value: `${summary.progressed ?? 0}`, note: pctLabel(summary.progressionRatePct) },
    { label: 'Two or more programs', value: summary.multiProgram ?? 0 },
    { label: 'Intro only so far', value: summary.introOnly ?? 0 },
    {
      label: 'Typical time to first program',
      value: summary.medianDaysToFirstProgram == null ? '—' : daysLabel(summary.medianDaysToFirstProgram),
    },
  ]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:grid-cols-3 lg:grid-cols-5">
      {items.map((i) => (
        <div key={i.label}>
          <dt className="text-sm text-muted-foreground">{i.label}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">
            {i.value}
            {i.note && <span className="ml-2 text-sm font-normal text-muted-foreground">{i.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const LESSON_TYPE_PLURAL = { private: 'privates', coaching: 'coachings', group: 'groups', party: 'parties' }

/** "5 groups · 2 parties": every type after the headline one, counts left only. */
function otherLessonsLeft(byType) {
  return byType.slice(1).map((t) => `${t.remaining} ${t.unit}`).join(' · ')
}

/** Headline type (privates when the package has them) as "4 of 5 privates". */
function leadLessonsLeft(lead) {
  return `${lead.remaining} of ${lead.total} ${LESSON_TYPE_PLURAL[lead.type] || 'lessons'}`
}

const LESSON_TYPE_TITLE = { private: 'Privates', coaching: 'Coaching', group: 'Groups', party: 'Parties' }

/** One row per lesson type: completed, scheduled, and left to schedule. Privates lead. */
function LessonsMeter({ remaining }) {
  if (!remaining || typeof remaining !== 'object') return null
  const types = remaining.byType?.length ? remaining.byType : [{ type: 'lessons', ...remaining }]
  return (
    <div className="mt-3 border-t pt-3">
      <table className="w-full text-xs tabular-nums">
        <thead>
          <tr className="text-[11px] text-muted-foreground">
            <th scope="col" className="pb-1 text-left font-medium">Lessons</th>
            <th scope="col" className="pb-1 text-right font-medium">Completed</th>
            <th scope="col" className="pb-1 text-right font-medium">Scheduled</th>
            <th scope="col" className="pb-1 text-right font-medium">Left</th>
          </tr>
        </thead>
        <tbody>
          {types.map((t, i) => (
            <tr key={t.type} className={i === 0 ? 'font-medium' : 'text-muted-foreground'}>
              <th scope="row" className={cn('py-0.5 text-left', i === 0 ? 'font-medium' : 'font-normal')}>{t.total} {LESSON_TYPE_TITLE[t.type] || 'Lessons'}</th>
              <td className="py-0.5 text-right">{t.completed ?? '—'}</td>
              <td className="py-0.5 text-right">{t.scheduled ?? '—'}</td>
              <td className="py-0.5 text-right">{t.remaining}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function LessonsLeftCell({ row }) {
  const byType = row.lessonsLeftByType || []
  if (!byType.length) return row.lessonsRemaining
  const others = otherLessonsLeft(byType)
  return (
    <div>
      <div className="whitespace-nowrap">{leadLessonsLeft(byType[0])}</div>
      {others && <div className="whitespace-nowrap text-xs text-muted-foreground">{others}</div>}
    </div>
  )
}

/** The journey: intro, then each program in order, with the wait between steps on the connector. */
function JourneyRail({ steps, tz }) {
  return (
    <ol className="flex gap-0 overflow-x-auto px-6 py-5" aria-label="Student journey">
      {steps.map((s, idx) => {
        const isIntro = s.kind === 'intro'
        const taughtTeachers = s.teachers.filter((t) => t.lessons > 0)
        return (
          <li key={s.id || `intro-${idx}`} className="flex shrink-0 items-stretch">
            {idx > 0 && (
              <div className="flex w-24 flex-col items-center justify-center px-2" aria-hidden={false}>
                <span className="text-xs tabular-nums text-muted-foreground">{s.daysFromPrevious === 0 ? 'Same day' : `+${daysLabel(s.daysFromPrevious)}`}</span>
                <span className="mt-1 h-px w-full bg-border" />
              </div>
            )}
            <div
              className={cn(
                'rounded-xl border p-3',
                isIntro ? 'w-60 border-dashed border-border bg-background' : 'w-72 border-border bg-card shadow-sm'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium leading-snug">{s.name}</p>
                {s.renewal && <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">Renewal</span>}
              </div>
              <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                {isIntro ? 'Intro' : `Step ${idx}`} · {studioDay(s.date, tz)}
              </p>
              {!isIntro && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {money(s.price)} price · {money(s.paidToDate)} paid
                </p>
              )}
              <div className="mt-2 text-sm">
                {isIntro ? (
                  <p>With {s.teachers[0]?.teacherName || 'Unassigned'}</p>
                ) : taughtTeachers.length ? (
                  <ul className="space-y-0.5">
                    {taughtTeachers.map((t) => (
                      <li key={t.teacherName} className="flex justify-between gap-2">
                        <span className="truncate">{t.teacherName}</span>
                        <span className="tabular-nums text-muted-foreground">{t.lessons} {t.lessons === 1 ? 'lesson' : 'lessons'}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">
                    {untaughtLabel(s)}
                  </p>
                )}
              </div>
              {!isIntro && <LessonsMeter remaining={s.lessonsRemaining} />}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function ProgressionTable({ rows, tz, totalCount }) {
  const [open, setOpen] = useState(() => new Set())
  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
        <p className="font-medium">No students match these filters</p>
        <p className="mt-1 text-sm text-muted-foreground">Students appear here once they attend an intro in the date range.</p>
      </div>
    )
  }
  return (
    <section aria-labelledby="progression-heading" className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 id="progression-heading" className="text-base font-semibold">Students</h2>
        <p className="text-xs text-muted-foreground">{totalCount} {totalCount === 1 ? 'student' : 'students'} · open a row to see their journey</p>
      </div>
      <ReportTableShell>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={reportTableHeadClass}>Student</TableHead>
                <TableHead className={reportTableHeadClass}>Intro date</TableHead>
                <TableHead className={reportTableHeadClass}>Intro type</TableHead>
                <TableHead className={reportTableHeadClass}>Latest program</TableHead>
                <TableHead className={reportTableHeadClass}>Teachers</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Intro to latest step</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Left to schedule</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const isOpen = open.has(r.id)
                const introOnly = r.programCount === 0
                return (
                  <Fragment key={r.id}>
                    <TableRow className={cn(isOpen ? 'bg-muted/30' : 'even:bg-muted/20')}>
                      <TableCell className={reportTableCellClass}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => toggle(r.id)}
                          className="inline-flex items-center gap-1.5 rounded font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          {r.studentName}
                        </button>
                      </TableCell>
                      <TableCell className={cn(reportTableCellClass, 'tabular-nums')}>{studioDay(r.introDate, tz)}</TableCell>
                      <TableCell className={reportTableCellClass}>{r.introType}</TableCell>
                      <TableCell className={reportTableCellClass}>
                        {introOnly ? (
                          <span className="text-muted-foreground">Intro only</span>
                        ) : (
                          <span>
                            {r.latestProgram}
                            {r.latestIsRenewal && <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">Renewal</span>}
                            {r.programCount > 1 && <span className="ml-1.5 text-xs text-muted-foreground">{r.programCount} programs</span>}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className={cn(reportTableCellClass, 'max-w-64 truncate')} title={r.teachers}>{r.teachers || '—'}</TableCell>
                      <TableCell className={cn(reportTableCellClass, 'text-right tabular-nums')}>{r.timeToLatestStep}</TableCell>
                      <TableCell className={cn(reportTableCellClass, 'text-right tabular-nums')}><LessonsLeftCell row={r} /></TableCell>
                    </TableRow>
                    {isOpen && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={7} className="bg-muted/20 p-0">
                          <JourneyRail steps={r.steps} tz={tz} />
                          {introOnly && <p className="px-6 pb-4 text-sm text-muted-foreground">No program bought after this intro yet.</p>}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </ReportTableShell>
    </section>
  )
}

export function StudentProgressionBody({ rows, summary, totalCount, filters, setFilters, programs, timezone }) {
  const programOptions = [{ value: '', label: 'All programs' }, ...(programs || []).map((p) => ({ value: p.id, label: p.label || p.name }))]
  return (
    <>
      <SummaryLine summary={summary} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Program</span>
        <div className="w-64">
          <SearchableSelect
            value={filters.programId || ''}
            onChange={(programId) => setFilters({ ...filters, programId })}
            options={programOptions}
            placeholder="All programs"
          />
        </div>
      </div>
      <ProgressionTable rows={rows} tz={timezone} totalCount={totalCount} />
    </>
  )
}

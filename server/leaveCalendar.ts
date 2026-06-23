import type { LeaveRequest, OnCallWeek, TeamMember } from './types.js'

export const teamMembers: TeamMember[] = [
  { id: 'alice', name: 'Alice' },
  { id: 'bob', name: 'Bob' },
  { id: 'charlie', name: 'Charlie' },
  { id: 'diana', name: 'Diana' },
]

export function hasDateRangeOverlap(
  firstStart: string,
  firstEnd: string,
  secondStart: string,
  secondEnd: string,
): boolean {
  return firstStart <= secondEnd && secondStart <= firstEnd
}

export function isValidDateRange(startDate: string, endDate: string): boolean {
  return Boolean(startDate && endDate && startDate <= endDate)
}

export function getMonday(date: Date): Date {
  const result = new Date(date)
  const day = result.getDay()
  const diff = day === 0 ? -6 : 1 - day

  result.setDate(result.getDate() + diff)
  result.setHours(0, 0, 0, 0)

  return result
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function getOnCallMemberForWeek(weekStart: Date): TeamMember {
  const referenceMonday = new Date('2024-01-01T00:00:00')
  const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000
  const weekIndex = Math.floor(
    (getMonday(weekStart).getTime() - referenceMonday.getTime()) / millisecondsPerWeek,
  )

  const normalizedIndex =
    ((weekIndex % teamMembers.length) + teamMembers.length) % teamMembers.length

  return teamMembers[normalizedIndex]
}

export function getApprovedConflictForWeek(
  memberId: string,
  weekStart: string,
  weekEnd: string,
  requests: LeaveRequest[],
): LeaveRequest | null {
  return (
    requests.find((request) => {
      return (
        request.memberId === memberId &&
        request.status === 'Approved' &&
        hasDateRangeOverlap(request.startDate, request.endDate, weekStart, weekEnd)
      )
    }) ?? null
  )
}

export function buildOnCallSchedule(
  startDate: Date,
  numberOfWeeks: number,
  requests: LeaveRequest[],
): OnCallWeek[] {
  const firstMonday = getMonday(startDate)

  return Array.from({ length: numberOfWeeks }, (_, index) => {
    const weekStartDate = addDays(firstMonday, index * 7)
    const weekEndDate = addDays(weekStartDate, 6)
    const weekStart = toDateInputValue(weekStartDate)
    const weekEnd = toDateInputValue(weekEndDate)
    const member = getOnCallMemberForWeek(weekStartDate)

    return {
      weekStart,
      weekEnd,
      member,
      conflict: getApprovedConflictForWeek(member.id, weekStart, weekEnd, requests),
    }
  })
}

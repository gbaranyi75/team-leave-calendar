export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected'

export type TeamMember = {
  id: string
  name: string
}

export type LeaveRequest = {
  id: string
  memberId: string
  startDate: string
  endDate: string
  reason: string
  status: LeaveStatus
}

export type OnCallWeek = {
  weekStart: string
  weekEnd: string
  member: TeamMember
  conflict: LeaveRequest | null
}

export type CreateLeaveRequestInput = {
  memberId: string
  startDate: string
  endDate: string
  reason: string
}

import cors from 'cors'
import express, { type Request, type Response } from 'express'
import {
  createLeaveRequest,
  findOverlappingLeave,
  getLeaveRequests,
  getTeamMembers,
  initializeDatabase,
  updateLeaveRequestStatus,
} from './db.js'
import { buildOnCallSchedule, isValidDateRange } from './leaveCalendar.js'
import type { CreateLeaveRequestInput, LeaveStatus } from './types.js'

const app = express()
const port = Number(process.env.PORT ?? 3001)
const allowedStatuses: LeaveStatus[] = ['Pending', 'Approved', 'Rejected']

initializeDatabase()

app.use(cors())
app.use(express.json())

function sendBadRequest(response: Response, message: string): void {
  response.status(400).json({ error: message })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseCreateLeaveRequest(body: unknown): CreateLeaveRequestInput | string {
  if (!isRecord(body)) {
    return 'Érvénytelen kérés.'
  }

  const memberId = typeof body.memberId === 'string' ? body.memberId.trim() : ''
  const startDate = typeof body.startDate === 'string' ? body.startDate : ''
  const endDate = typeof body.endDate === 'string' ? body.endDate : ''
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''

  if (!memberId) {
    return 'A csapattag megadása kötelező.'
  }

  if (!reason) {
    return 'Az indok megadása kötelező.'
  }

  if (!isValidDateRange(startDate, endDate)) {
    return 'Adj meg érvényes dátumtartományt.'
  }

  return { memberId, startDate, endDate, reason }
}

function parseLeaveStatus(body: unknown): { status: LeaveStatus } | string {
  if (!isRecord(body) || typeof body.status !== 'string') {
    return 'A státusz megadása kötelező.'
  }

  if (!allowedStatuses.includes(body.status as LeaveStatus)) {
    return 'Érvénytelen státusz.'
  }

  return { status: body.status as LeaveStatus }
}

app.get('/api/health', (_request: Request, response: Response) => {
  response.json({ ok: true })
})

app.get('/api/team-members', (_request: Request, response: Response) => {
  response.json(getTeamMembers())
})

app.get('/api/leave-requests', (_request: Request, response: Response) => {
  response.json(getLeaveRequests())
})

app.post('/api/leave-requests', (request: Request, response: Response) => {
  const parsedRequest = parseCreateLeaveRequest(request.body)

  if (typeof parsedRequest === 'string') {
    sendBadRequest(response, parsedRequest)
    return
  }

  const memberExists = getTeamMembers().some((member) => member.id === parsedRequest.memberId)

  if (!memberExists) {
    sendBadRequest(response, 'Ismeretlen csapattag.')
    return
  }

  const overlappingRequest = findOverlappingLeave(parsedRequest)

  if (overlappingRequest) {
    sendBadRequest(response, 'A csapattagnak már van kérelme erre az időszakra.')
    return
  }

  response.status(201).json(createLeaveRequest(parsedRequest))
})

app.patch('/api/leave-requests/:id/status', (request: Request, response: Response) => {
  const requestId = request.params.id
  const status = parseLeaveStatus(request.body)

  if (typeof requestId !== 'string') {
    sendBadRequest(response, 'Érvénytelen kérelemazonosító.')
    return
  }

  if (typeof status === 'string') {
    sendBadRequest(response, status)
    return
  }

  const updatedRequest = updateLeaveRequestStatus(requestId, status.status)

  if (!updatedRequest) {
    response.status(404).json({ error: 'A kérelem nem található.' })
    return
  }

  response.json(updatedRequest)
})

app.get('/api/on-call-schedule', (request: Request, response: Response) => {
  const weeks = Number(request.query.weeks ?? 8)
  const safeWeeks = Number.isInteger(weeks) && weeks > 0 && weeks <= 26 ? weeks : 8

  response.json(buildOnCallSchedule(new Date(), safeWeeks, getLeaveRequests()))
})

app.listen(port, () => {
  console.log(`Backend API fut: http://localhost:${port}`)
})

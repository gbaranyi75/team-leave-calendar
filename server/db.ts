import Database from 'better-sqlite3'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hasDateRangeOverlap, teamMembers } from './leaveCalendar.js'
import type { CreateLeaveRequestInput, LeaveRequest, LeaveStatus, TeamMember } from './types.js'

type LeaveRequestRow = {
  id: string
  member_id: string
  start_date: string
  end_date: string
  reason: string
  status: LeaveStatus
}

const serverDirectory = dirname(fileURLToPath(import.meta.url))
const databasePath = join(serverDirectory, 'data', 'team-leave-calendar.sqlite')

mkdirSync(dirname(databasePath), { recursive: true })

export const db = new Database(databasePath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

function mapLeaveRequest(row: LeaveRequestRow): LeaveRequest {
  return {
    id: row.id,
    memberId: row.member_id,
    startDate: row.start_date,
    endDate: row.end_date,
    reason: row.reason,
    status: row.status,
  }
}

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Pending', 'Approved', 'Rejected')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (member_id) REFERENCES team_members (id)
    );
  `)

  const insertMember = db.prepare(`
    INSERT INTO team_members (id, name)
    VALUES (@id, @name)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name
  `)

  const seedMembers = db.transaction((members: TeamMember[]) => {
    for (const member of members) {
      insertMember.run(member)
    }
  })

  seedMembers(teamMembers)
}

export function getTeamMembers(): TeamMember[] {
  return db.prepare('SELECT id, name FROM team_members ORDER BY rowid').all() as TeamMember[]
}

export function getLeaveRequests(): LeaveRequest[] {
  const rows = db
    .prepare(
      `
        SELECT id, member_id, start_date, end_date, reason, status
        FROM leave_requests
        ORDER BY created_at DESC, start_date DESC
      `,
    )
    .all() as LeaveRequestRow[]

  return rows.map(mapLeaveRequest)
}

export function getLeaveRequestById(id: string): LeaveRequest | null {
  const row = db
    .prepare(
      `
        SELECT id, member_id, start_date, end_date, reason, status
        FROM leave_requests
        WHERE id = ?
      `,
    )
    .get(id) as LeaveRequestRow | undefined

  return row ? mapLeaveRequest(row) : null
}

export function findOverlappingLeave(input: {
  memberId: string
  startDate: string
  endDate: string
}): LeaveRequest | null {
  const rows = db
    .prepare(
      `
        SELECT id, member_id, start_date, end_date, reason, status
        FROM leave_requests
        WHERE member_id = ?
      `,
    )
    .all(input.memberId) as LeaveRequestRow[]

  const overlappingRow = rows.find((row) =>
    hasDateRangeOverlap(row.start_date, row.end_date, input.startDate, input.endDate),
  )

  return overlappingRow ? mapLeaveRequest(overlappingRow) : null
}

export function createLeaveRequest(input: CreateLeaveRequestInput): LeaveRequest {
  const request: LeaveRequest = {
    id: randomUUID(),
    memberId: input.memberId,
    startDate: input.startDate,
    endDate: input.endDate,
    reason: input.reason,
    status: 'Pending',
  }

  db.prepare(
    `
      INSERT INTO leave_requests (id, member_id, start_date, end_date, reason, status)
      VALUES (@id, @memberId, @startDate, @endDate, @reason, @status)
    `,
  ).run(request)

  return request
}

export function updateLeaveRequestStatus(id: string, status: LeaveStatus): LeaveRequest | null {
  db.prepare('UPDATE leave_requests SET status = ? WHERE id = ?').run(status, id)
  return getLeaveRequestById(id)
}

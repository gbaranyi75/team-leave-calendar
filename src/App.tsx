import { useCallback, useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import './App.css'
import { isValidDateRange } from './lib/leaveCalendar'
import type { LeaveRequest, LeaveStatus, OnCallWeek, TeamMember } from './lib/leaveCalendar'

type FormState = {
  memberId: string
  startDate: string
  endDate: string
  reason: string
}

type ApiError = {
  error?: string
}

const initialFormState: FormState = {
  memberId: '',
  startDate: '',
  endDate: '',
  reason: '',
}

const statusOptions: LeaveStatus[] = ['Pending', 'Approved', 'Rejected']

const statusLabels: Record<LeaveStatus, string> = {
  Pending: 'Függőben',
  Approved: 'Jóváhagyva',
  Rejected: 'Elutasítva',
}

async function getApiError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as ApiError
  return body.error ?? 'A művelet nem sikerült. Próbáld újra.'
}

function App() {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [requests, setRequests] = useState<LeaveRequest[]>([])
  const [schedule, setSchedule] = useState<OnCallWeek[]>([])
  const [form, setForm] = useState<FormState>(initialFormState)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  function getMemberName(memberId: string): string {
    return members.find((member) => member.id === memberId)?.name ?? 'Ismeretlen'
  }

  const loadData = useCallback(async () => {
    setIsLoading(true)

    try {
      const [membersResponse, requestsResponse, scheduleResponse] = await Promise.all([
        fetch('/api/team-members'),
        fetch('/api/leave-requests'),
        fetch('/api/on-call-schedule?weeks=8'),
      ])

      if (!membersResponse.ok || !requestsResponse.ok || !scheduleResponse.ok) {
        throw new Error('Az adatok betöltése nem sikerült.')
      }

      const [nextMembers, nextRequests, nextSchedule] = (await Promise.all([
        membersResponse.json(),
        requestsResponse.json(),
        scheduleResponse.json(),
      ])) as [TeamMember[], LeaveRequest[], OnCallWeek[]]

      setMembers(nextMembers)
      setRequests(nextRequests)
      setSchedule(nextSchedule)
      setForm((currentForm) =>
        currentForm.memberId || nextMembers.length === 0
          ? currentForm
          : { ...currentForm, memberId: nextMembers[0].id },
      )
      setError('')
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Váratlan hiba történt.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => {
      void loadData()
    })
  }, [loadData])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextRequest = {
      memberId: form.memberId,
      startDate: form.startDate,
      endDate: form.endDate,
      reason: form.reason.trim(),
    }

    if (!nextRequest.memberId) {
      setError('Válassz csapattagot.')
      return
    }

    if (!nextRequest.reason) {
      setError('Az indok megadása kötelező.')
      return
    }

    if (!isValidDateRange(nextRequest.startDate, nextRequest.endDate)) {
      setError('Adj meg érvényes dátumtartományt.')
      return
    }

    setIsSaving(true)

    try {
      const response = await fetch('/api/leave-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextRequest),
      })

      if (!response.ok) {
        throw new Error(await getApiError(response))
      }

      setForm((currentForm) => ({ ...initialFormState, memberId: currentForm.memberId }))
      await loadData()
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Váratlan hiba történt.')
    } finally {
      setIsSaving(false)
    }
  }

  async function updateStatus(requestId: string, status: LeaveStatus) {
    setIsSaving(true)

    try {
      const response = await fetch(`/api/leave-requests/${requestId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })

      if (!response.ok) {
        throw new Error(await getApiError(response))
      }

      await loadData()
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Váratlan hiba történt.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Szabadságnyilvántartó naptár</p>
          <h1>Szabadságkérelmek és ügyeleti tervezés</h1>
        </div>
        <div className="metric">
          <span>{requests.length}</span>
          <small>Kérelem</small>
        </div>
      </header>

      {error ? <p className="app-error">{error}</p> : null}

      <section className="workspace" aria-label="Szabadságtervező munkaterület">
        <form className="request-form" onSubmit={handleSubmit}>
          <div className="section-heading">
            <h2>Új szabadságkérelem</h2>
            <p>A kérelmek az adatbázisban tárolódnak.</p>
          </div>

          <label>
            Csapattag
            <select
              value={form.memberId}
              disabled={isLoading || isSaving}
              onChange={(event) => setForm({ ...form, memberId: event.target.value })}
            >
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>

          <div className="date-row">
            <label>
              Kezdő dátum
              <input
                type="date"
                value={form.startDate}
                disabled={isLoading || isSaving}
                onChange={(event) => setForm({ ...form, startDate: event.target.value })}
              />
            </label>
            <label>
              Záró dátum
              <input
                type="date"
                value={form.endDate}
                disabled={isLoading || isSaving}
                onChange={(event) => setForm({ ...form, endDate: event.target.value })}
              />
            </label>
          </div>

          <label>
            Indok
            <textarea
              value={form.reason}
              disabled={isLoading || isSaving}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              rows={4}
              placeholder="Családi esemény, nyaralás, képzés..."
            />
          </label>

          <button type="submit" className="primary-action" disabled={isLoading || isSaving}>
            {isSaving ? 'Mentés folyamatban...' : 'Kérelem hozzáadása'}
          </button>
        </form>

        <section className="panel" aria-labelledby="requests-title">
          <div className="section-heading">
            <h2 id="requests-title">Kérelmek</h2>
            <p>A státusz a kérelmek elbírálásakor módosítható.</p>
          </div>

          {isLoading ? (
            <p className="empty-state">Adatok betöltése...</p>
          ) : requests.length === 0 ? (
            <p className="empty-state">Még nincs szabadságkérelem.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Csapattag</th><th>Dátumok</th><th>Indok</th><th>Státusz</th></tr></thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>{getMemberName(request.memberId)}</td>
                      <td>{request.startDate} - {request.endDate}</td>
                      <td>{request.reason}</td>
                      <td>
                        <select
                          className={`status-select status-${request.status.toLowerCase()}`}
                          value={request.status}
                          disabled={isLoading || isSaving}
                          onChange={(event) => void updateStatus(request.id, event.target.value as LeaveStatus)}
                        >
                          {statusOptions.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>

      <section className="panel schedule-panel" aria-labelledby="schedule-title">
        <div className="section-heading"><h2 id="schedule-title">A következő nyolc ügyeleti hét</h2><p>A rotáció Alice-szel indul a 2024-01-01-i héten.</p></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Hét</th><th>Ügyeletes</th><th>Konfliktus</th></tr></thead>
            <tbody>
              {schedule.map((week) => (
                <tr key={week.weekStart} className={week.conflict ? 'conflict-row' : ''}>
                  <td>{week.weekStart} - {week.weekEnd}</td>
                  <td>{week.member.name}</td>
                  <td>{week.conflict ? <span className="conflict-badge">Jóváhagyott szabadság: {week.conflict.startDate} - {week.conflict.endDate}</span> : <span className="muted">Nincs konfliktus</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}

export default App

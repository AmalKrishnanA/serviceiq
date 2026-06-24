import { useState, useEffect } from 'react'
import { api } from '../api/client'
import Layout from '../components/Layout'
import JobCard from '../components/JobCard'

function StatCard({ label, value, accent }) {
  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3 flex-1 min-w-0">
      <p className="text-slate-400 text-xs mb-1">{label}</p>
      <p className={`text-2xl font-bold ${accent || 'text-white'}`}>{value ?? '—'}</p>
    </div>
  )
}

export default function Dashboard() {
  const [jobs, setJobs] = useState([])
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [jobsData, healthData] = await Promise.all([
          api.get(`/jobs?date=${today}`),
          api.get('/health').catch(() => null)
        ])
        setJobs(jobsData.jobs || [])
        setHealth(healthData)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [today])

  const totalJobs = jobs.length
  const pendingPDI = jobs.filter(j => j.status === 'pdi_ready').length
  const completedSignoffs = jobs.filter(j => j.status === 'signed_off').length

  const aiReady = health?.ollama?.reachable === true

  const sortOrder = { pdi_in_progress: 0, pdi_ready: 1, open: 2, signed_off: 3 }
  const sortedJobs = [...jobs].sort((a, b) =>
    (sortOrder[a.status] ?? 9) - (sortOrder[b.status] ?? 9)
  )

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Job Queue</h2>
            <p className="text-slate-400 text-sm mt-0.5">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
            aiReady
              ? 'bg-emerald-600/20 text-emerald-400 ring-1 ring-emerald-600/40'
              : 'bg-red-600/20 text-red-400 ring-1 ring-red-600/40'
          }`}>
            <span className={`w-2 h-2 rounded-full ${aiReady ? 'bg-emerald-400' : 'bg-red-400'}`} />
            {aiReady ? 'AI Ready' : 'AI Offline'}
          </div>
        </div>

        <div className="flex gap-3">
          <StatCard label="Total Jobs" value={totalJobs} />
          <StatCard label="Pending PDI" value={pendingPDI} accent="text-amber-400" />
          <StatCard label="Signed Off" value={completedSignoffs} accent="text-emerald-400" />
        </div>

        {loading && (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-3 text-slate-400">
              <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              Loading jobs…
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-600/15 border border-red-600/40 rounded-lg px-4 py-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        {!loading && !error && sortedJobs.length === 0 && (
          <div className="text-center py-16 text-slate-500">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            No jobs scheduled for today
          </div>
        )}

        {!loading && (
          <div className="grid gap-3 sm:grid-cols-2">
            {sortedJobs.map(job => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}

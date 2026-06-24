import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import Layout from '../components/Layout'
import ChecklistItem from '../components/ChecklistItem'

function Section({ title, items, color, onUpdate }) {
  const [open, setOpen] = useState(true)
  const done = items.filter(i => i.status === 'pass' || i.status === 'fail' || i.status === 'flag').length

  return (
    <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
          <span className="font-semibold text-white">{title}</span>
          <span className="text-slate-400 text-sm">({items.length})</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">{done}/{items.length}</span>
          <svg
            className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>
      {open && (
        <div className="px-3 pb-3 flex flex-col gap-2">
          {items.map(item => (
            <ChecklistItem key={item.id} item={item} onUpdate={onUpdate} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function Checklist() {
  const { id: jobId } = useParams()
  const navigate = useNavigate()

  const [job, setJob] = useState(null)
  const [checklist, setChecklist] = useState(null)
  const [items, setItems] = useState([])
  const [generating, setGenerating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [jobData, checklistData] = await Promise.all([
          api.get(`/jobs/${jobId}`),
          api.get(`/checklists/job/${jobId}`).catch(() => null)
        ])
        setJob(jobData.job)
        if (checklistData?.checklist) {
          setChecklist(checklistData.checklist)
          setItems(checklistData.items || [])
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [jobId])

  async function generateChecklist() {
    setGenerating(true)
    setError('')
    try {
      const data = await api.post('/checklists/generate', { job_id: jobId })
      setChecklist({ id: data.checklist_id, vehicle_summary: data.vehicle_summary, model_used: data.model_used })
      setItems(data.items || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  const handleUpdate = useCallback(async (itemId, patch) => {
    setItems(prev => prev.map(i => i.id === itemId ? { ...i, ...patch } : i))
    try {
      await api.patch(`/checklists/items/${itemId}`, patch)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const critical = items.filter(i => i.category === 'critical')
  const predictive = items.filter(i => i.category === 'predictive')
  const routine = items.filter(i => i.category === 'routine')

  const DONE_STATUSES = ['pass', 'fail', 'flagged']
  const requiredItems = items.filter(i => i.pass_fail_required !== false)
  const completedRequired = requiredItems.filter(i => DONE_STATUSES.includes(i.status))
  const allDone = requiredItems.length > 0 && completedRequired.length === requiredItems.length
  const totalDone = items.filter(i => DONE_STATUSES.includes(i.status)).length

  const vehicle = job?.vehicle || job

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-24">
          <svg className="animate-spin w-6 h-6 text-teal-400" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="pb-28 space-y-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="p-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h2 className="text-xl font-bold text-white">
              {vehicle?.registration || `Job #${jobId}`}
            </h2>
            <p className="text-slate-400 text-sm">
              {vehicle?.make} {vehicle?.model}
              {vehicle?.mileage ? ` · ${vehicle.mileage.toLocaleString('en-IN')} km` : ''}
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-red-600/15 border border-red-600/40 rounded-lg px-4 py-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        {checklist?.vehicle_summary && (
          <div className="bg-slate-800 rounded-xl border-l-4 border-teal-600 px-4 py-3">
            <p className="text-xs text-teal-400 font-medium mb-1 uppercase tracking-wide">AI Vehicle Summary</p>
            <p className="text-slate-300 text-sm italic leading-relaxed">{checklist.vehicle_summary}</p>
            {checklist.model_used && (
              <p className="text-xs text-slate-500 mt-2">Model: {checklist.model_used}</p>
            )}
          </div>
        )}

        {!checklist && !generating && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 text-center">
            <svg className="w-10 h-10 mx-auto mb-3 text-teal-600/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            <p className="text-white font-medium mb-1">No checklist generated yet</p>
            <p className="text-slate-400 text-sm mb-4">AI will analyse the vehicle's service history to create a personalised inspection list.</p>
            <button
              onClick={generateChecklist}
              className="bg-teal-600 hover:bg-teal-500 text-white font-semibold px-6 py-2.5 rounded-lg transition-colors"
            >
              Generate Checklist
            </button>
          </div>
        )}

        {generating && (
          <div className="bg-slate-800 rounded-xl border border-teal-600/30 p-6 text-center">
            <svg className="animate-spin w-8 h-8 mx-auto mb-3 text-teal-400" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
            </svg>
            <p className="text-teal-400 font-medium">Analysing service history…</p>
            <p className="text-slate-400 text-sm mt-1">This may take a few moments</p>
          </div>
        )}

        {items.length > 0 && (
          <div className="space-y-3">
            {critical.length > 0 && (
              <Section title="Critical" items={critical} color="bg-red-500" onUpdate={handleUpdate} />
            )}
            {predictive.length > 0 && (
              <Section title="Predictive" items={predictive} color="bg-amber-400" onUpdate={handleUpdate} />
            )}
            {routine.length > 0 && (
              <Section title="Routine" items={routine} color="bg-emerald-500" onUpdate={handleUpdate} />
            )}
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur border-t border-slate-700 px-4 py-3 z-30">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-32 h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-500 rounded-full transition-all"
                  style={{ width: items.length > 0 ? `${(totalDone / items.length) * 100}%` : '0%' }}
                />
              </div>
              <span className="text-sm text-slate-400 whitespace-nowrap">{totalDone} / {items.length}</span>
            </div>
            <button
              onClick={() => navigate(`/jobs/${jobId}/signoff`)}
              disabled={!allDone}
              className="bg-teal-600 hover:bg-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 rounded-lg transition-colors text-sm whitespace-nowrap"
            >
              Proceed to Sign-off
            </button>
          </div>
        </div>
      )}
    </Layout>
  )
}

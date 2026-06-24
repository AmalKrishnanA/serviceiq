import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import Layout from '../components/Layout'

function TimelineEntry({ entry }) {
  return (
    <div className="relative pl-8">
      <div className="absolute left-0 top-1.5 w-3 h-3 rounded-full bg-teal-600 ring-2 ring-slate-900" />
      <div className="absolute left-1.5 top-4 bottom-0 w-px bg-slate-700" />
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 mb-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <p className="text-white font-medium text-sm">{entry.job_type || 'Service'}</p>
            <p className="text-slate-400 text-xs mt-0.5">
              {new Date(entry.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              {entry.mileage ? ` · ${entry.mileage.toLocaleString('en-IN')} km` : ''}
            </p>
          </div>
        </div>

        {entry.parts_replaced && entry.parts_replaced.length > 0 && (
          <div className="mt-2">
            <p className="text-xs text-slate-400 mb-1">Parts replaced</p>
            <div className="flex flex-wrap gap-1.5">
              {entry.parts_replaced.map((part, i) => (
                <span key={i} className="bg-slate-700 text-slate-300 text-xs px-2 py-0.5 rounded">
                  {part}
                </span>
              ))}
            </div>
          </div>
        )}

        {entry.notes && (
          <p className="text-slate-400 text-xs mt-2 italic">{entry.notes}</p>
        )}
      </div>
    </div>
  )
}

export default function VehicleHistory() {
  const { id: vehicleId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const jobId = searchParams.get('job')

  const [vehicle, setVehicle] = useState(null)
  const [history, setHistory] = useState([])
  const [dtcs, setDtcs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await api.get(`/vehicles/${vehicleId}`)
        setVehicle(data.vehicle)
        const serviceHistory = (data.vehicle?.service_history || data.jobs || [])
          .sort((a, b) => new Date(b.date) - new Date(a.date))
        setHistory(serviceHistory)
        setDtcs(data.vehicle?.active_dtcs || [])
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [vehicleId])

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => jobId ? navigate(`/jobs/${jobId}/checklist`) : navigate('/dashboard')}
            className="p-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h2 className="text-xl font-bold text-white">
              {vehicle ? `${vehicle.registration}` : 'Vehicle History'}
            </h2>
            {vehicle && (
              <p className="text-slate-400 text-sm">
                {vehicle.make} {vehicle.model}
                {vehicle.year ? ` · ${vehicle.year}` : ''}
              </p>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-600/15 border border-red-600/40 rounded-lg px-4 py-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-24">
            <svg className="animate-spin w-6 h-6 text-teal-400" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
            </svg>
          </div>
        )}

        {!loading && dtcs.length > 0 && (
          <div className="bg-slate-800 rounded-xl border border-red-600/30 p-4">
            <h3 className="font-semibold text-red-400 mb-3 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Active DTCs ({dtcs.length})
            </h3>
            <div className="space-y-2">
              {dtcs.map((dtc, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded shrink-0">
                    {dtc.code}
                  </span>
                  <p className="text-slate-300 text-sm">{dtc.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && (
          <div>
            <h3 className="font-semibold text-white mb-4">Service Timeline</h3>
            {history.length === 0 ? (
              <p className="text-slate-500 text-sm">No service history found.</p>
            ) : (
              <div>
                {history.map((entry, i) => (
                  <TimelineEntry key={entry.id || i} entry={entry} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  )
}

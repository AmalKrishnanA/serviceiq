import { useNavigate } from 'react-router-dom'
import StatusBadge from './StatusBadge'

export default function JobCard({ job }) {
  const navigate = useNavigate()

  const canStartPDI = job.status === 'pdi_ready' || job.status === 'pdi_in_progress'

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 flex flex-col gap-3 hover:border-slate-600 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-white tracking-wide">
            {job.registration || job.vehicle?.registration}
          </p>
          <p className="text-slate-400 text-sm">
            {job.vehicle?.make} {job.vehicle?.model}
            {job.vehicle?.year ? ` · ${job.vehicle.year}` : ''}
          </p>
        </div>
        <StatusBadge status={job.status} />
      </div>

      <div className="flex items-center gap-4 text-sm text-slate-400">
        <span className="flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          {job.job_type || 'General Service'}
        </span>
        {job.advisor_name && (
          <span className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            {job.advisor_name}
          </span>
        )}
      </div>

      {canStartPDI && (
        <button
          onClick={() => navigate(`/jobs/${job.id}/checklist`)}
          className="mt-1 w-full bg-teal-600 hover:bg-teal-500 text-white font-medium py-2.5 px-4 rounded-lg transition-colors text-sm"
        >
          {job.status === 'pdi_in_progress' ? 'Continue PDI' : 'Start PDI'}
        </button>
      )}

      {job.status === 'signed_off' && (
        <button
          onClick={() => navigate(`/jobs/${job.id}/signoff`)}
          className="mt-1 w-full bg-slate-700 hover:bg-slate-600 text-slate-300 font-medium py-2.5 px-4 rounded-lg transition-colors text-sm"
        >
          View Sign-off
        </button>
      )}
    </div>
  )
}

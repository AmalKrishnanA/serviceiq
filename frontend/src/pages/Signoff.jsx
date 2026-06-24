import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import Layout from '../components/Layout'
import SignaturePad from '../components/SignaturePad'

export default function Signoff() {
  const { id: jobId } = useParams()
  const navigate = useNavigate()
  const sigRef = useRef(null)

  const [job, setJob] = useState(null)
  const [checklist, setChecklist] = useState(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [signoff, setSignoff] = useState(null)

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const [jobData, checklistData] = await Promise.all([
          api.get(`/jobs/${jobId}`),
          api.get(`/checklists/job/${jobId}`)
        ])
        setJob(jobData.job)
        setChecklist(checklistData.checklist)
        setItems(checklistData.items || [])
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [jobId])

  const flaggedItems = items.filter(i => i.status === 'flag' || i.status === 'fail')
  const failedItems = items.filter(i => i.status === 'fail')
  const vehicle = job?.vehicle || job

  async function handleSubmit() {
    const signatureData = sigRef.current?.getSignatureDataURL()
    if (!signatureData) {
      setError('Please sign before completing the sign-off.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const data = await api.post('/signoffs', {
        job_id: jobId,
        signature_data: signatureData,
        flags_for_customer: flaggedItems.map(i => ({
          id: i.id,
          title: i.title || i.check_title,
          status: i.status,
          advisor_note: i.advisor_note
        }))
      })
      setSignoff(data.signoff)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleWhatsApp() {
    if (!signoff?.id) return
    try {
      await api.patch(`/signoffs/${signoff.id}/whatsapp`, {})
    } catch {
      // stub
    }
  }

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

  if (signoff) {
    return (
      <Layout>
        <div className="text-center py-12 space-y-6">
          <div className="w-16 h-16 bg-emerald-600/20 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Sign-off Complete</h2>
            <p className="text-slate-400 mt-1">
              {vehicle?.registration} has been successfully signed off.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={handleWhatsApp}
              className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-5 py-3 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              Send WhatsApp
            </button>
            <button
              onClick={() => {}}
              className="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white font-semibold px-5 py-3 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download PDF
            </button>
          </div>
          <button
            onClick={() => navigate('/dashboard')}
            className="text-teal-400 hover:text-teal-300 text-sm transition-colors"
          >
            Back to dashboard
          </button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/jobs/${jobId}/checklist`)}
            className="p-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h2 className="text-xl font-bold text-white">Sign-off</h2>
            <p className="text-slate-400 text-sm">{vehicle?.registration}</p>
          </div>
        </div>

        {error && (
          <div className="bg-red-600/15 border border-red-600/40 rounded-lg px-4 py-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-3">
          <h3 className="font-semibold text-white">Vehicle Summary</h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div>
              <p className="text-slate-400">Registration</p>
              <p className="text-white">{vehicle?.registration || '—'}</p>
            </div>
            <div>
              <p className="text-slate-400">Make / Model</p>
              <p className="text-white">{vehicle?.make} {vehicle?.model}</p>
            </div>
            <div>
              <p className="text-slate-400">Flagged Items</p>
              <p className={`font-medium ${flaggedItems.length > 0 ? 'text-amber-400' : 'text-slate-300'}`}>
                {flaggedItems.length}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Failed Items</p>
              <p className={`font-medium ${failedItems.length > 0 ? 'text-red-400' : 'text-slate-300'}`}>
                {failedItems.length}
              </p>
            </div>
          </div>
        </div>

        {flaggedItems.length > 0 && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-3">
            <h3 className="font-semibold text-white">Flags for Customer</h3>
            <div className="space-y-2">
              {flaggedItems.map(item => (
                <div
                  key={item.id}
                  className={`rounded-lg border px-3 py-2.5 ${
                    item.status === 'fail'
                      ? 'border-red-600/40 bg-red-600/10'
                      : 'border-amber-500/40 bg-amber-500/10'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className={`text-xs font-medium uppercase ${item.status === 'fail' ? 'text-red-400' : 'text-amber-400'}`}>
                      {item.status}
                    </span>
                    <span className="text-white text-sm">{item.title || item.check_title}</span>
                  </div>
                  {item.advisor_note && (
                    <p className="text-slate-400 text-xs mt-0.5">{item.advisor_note}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-3">
          <h3 className="font-semibold text-white">Advisor Signature</h3>
          <SignaturePad ref={sigRef} />
        </div>

        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full bg-teal-600 hover:bg-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-xl transition-colors"
        >
          {submitting ? 'Submitting…' : 'Complete Sign-off'}
        </button>
      </div>
    </Layout>
  )
}

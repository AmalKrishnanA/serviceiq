import { useState } from 'react'

const CATEGORY_CONFIG = {
  critical: {
    label: 'Critical',
    classes: 'bg-red-600/20 text-red-400 ring-1 ring-red-600/40'
  },
  predictive: {
    label: 'Predictive',
    classes: 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/40'
  },
  routine: {
    label: 'Routine',
    classes: 'bg-emerald-600/20 text-emerald-400 ring-1 ring-emerald-600/40'
  }
}

export default function ChecklistItem({ item, onUpdate }) {
  const [expanded, setExpanded] = useState(false)
  const [note, setNote] = useState(item.advisor_note || '')

  const category = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.routine
  const showNote = item.status === 'fail' || item.status === 'flagged'

  function handleStatusToggle(newStatus) {
    const next = item.status === newStatus ? 'pending' : newStatus
    onUpdate(item.id, { status: next, advisor_note: note })
  }

  function handleNoteBlur() {
    if (item.status === 'fail' || item.status === 'flagged') {
      onUpdate(item.id, { status: item.status, advisor_note: note })
    }
  }

  return (
    <div className={`bg-slate-800 rounded-lg border transition-colors ${
      item.status === 'pass' ? 'border-emerald-600/40' :
      item.status === 'fail' ? 'border-red-600/40' :
      item.status === 'flagged' ? 'border-amber-500/40' :
      'border-slate-700'
    }`}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${category.classes}`}>
                {category.label}
              </span>
              {item.priority_score !== undefined && (
                <span className="text-xs text-slate-500">Score: {item.priority_score}</span>
              )}
              {item.estimated_minutes && (
                <span className="text-xs text-slate-500">~{item.estimated_minutes} min</span>
              )}
            </div>
            <p className="text-white font-medium text-sm leading-snug">{item.check_title}</p>
          </div>
        </div>

        {item.reasoning && (
          <div className="mt-2">
            <button
              onClick={() => setExpanded(e => !e)}
              className="text-xs text-teal-400 hover:text-teal-300 flex items-center gap-1 transition-colors"
            >
              <svg
                className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-90' : ''}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              {expanded ? 'Hide reasoning' : 'Show reasoning'}
            </button>
            {expanded && (
              <p className="mt-2 text-slate-400 text-xs italic leading-relaxed border-l-2 border-teal-600/50 pl-3">
                {item.reasoning}
              </p>
            )}
          </div>
        )}

        <div className="flex gap-2 mt-3">
          <button
            onClick={() => handleStatusToggle('pass')}
            className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
              item.status === 'pass'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-emerald-600/20 hover:text-emerald-400'
            }`}
          >
            Pass
          </button>
          <button
            onClick={() => handleStatusToggle('fail')}
            className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
              item.status === 'fail'
                ? 'bg-red-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-red-600/20 hover:text-red-400'
            }`}
          >
            Fail
          </button>
          <button
            onClick={() => handleStatusToggle('flagged')}
            className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
              item.status === 'flagged'
                ? 'bg-amber-500 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-amber-500/20 hover:text-amber-400'
            }`}
          >
            Flag
          </button>
        </div>

        {showNote && (
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            onBlur={handleNoteBlur}
            placeholder="Add advisor note…"
            rows={2}
            className="mt-3 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 resize-none focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        )}
      </div>
    </div>
  )
}

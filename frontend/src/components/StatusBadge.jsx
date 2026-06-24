const STATUS_CONFIG = {
  open: {
    label: 'Open',
    classes: 'bg-slate-700 text-slate-300'
  },
  pdi_ready: {
    label: 'PDI Ready',
    classes: 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/40'
  },
  pdi_in_progress: {
    label: 'In Progress',
    classes: 'bg-teal-600/20 text-teal-400 ring-1 ring-teal-600/40'
  },
  signed_off: {
    label: 'Signed Off',
    classes: 'bg-emerald-600/20 text-emerald-400 ring-1 ring-emerald-600/40'
  }
}

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || {
    label: status,
    classes: 'bg-slate-700 text-slate-300'
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.classes}`}>
      {config.label}
    </span>
  )
}

function buildVehicleContext(data) {
  const serviceHistory = (data.serviceHistory || [])
    .map(s => `- ${s.date} | ${s.mileage}km | ${s.jobType} | Parts: ${(s.partsReplaced || []).join(', ') || 'none'} | Notes: ${s.notes || '—'}`)
    .join('\n') || '- No prior service history on record';

  const activeDTCs = (data.dtcs?.active || [])
    .map(d => `- ${d.code}: ${d.description}`)
    .join('\n') || '- None';

  const clearedDTCs = (data.dtcs?.cleared || [])
    .map(d => `- ${d.code}: ${d.description} (cleared ${d.clearedDate})`)
    .join('\n') || '- None';

  const tsbs = (data.tsbs || [])
    .map(t => `- TSB ${t.id}: ${t.description}`)
    .join('\n') || '- None';

  return `
VEHICLE PROFILE
- Registration: ${data.registration}
- Make/Model/Variant: ${data.make} ${data.model} ${data.variant || ''}
- Year: ${data.year}
- Engine: ${data.engine || 'Not specified'}
- Total mileage: ${data.mileage} km
- Current job: ${data.currentJob.type} — Job #${data.currentJob.id}
- Advisor notes: ${data.currentJob.advisorNotes || 'None'}

SERVICE HISTORY (chronological, most recent first)
${serviceHistory}

ACTIVE FAULT CODES (OBD)
${activeDTCs}

PREVIOUSLY CLEARED CODES
${clearedDTCs}

MANUFACTURER ALERTS
${tsbs}
`.trim();
}

module.exports = { buildVehicleContext };

# ServiceIQ — Claude Code Project Briefing

> Paste this file at the start of your Claude Code session with:
> `claude` → then paste the contents, or reference it with `@serviceiq_claude_code_briefing.md`

---

## What we are building

**ServiceIQ** — an AI-powered pre-delivery inspection (PDI) checklist tool for automotive service centres (initially two-wheeler dealerships in India). The system reads a vehicle's service history, runs it through a local AI model, and generates a prioritised checklist for the service advisor before the vehicle is released to the customer.

---

## Core architecture decisions (already made)

### AI layer
- **Local LLM only** — no external AI API sees vehicle or customer data
- Run **Ollama** on-premise at each dealership (or on a regional private server)
- Recommended models: **Llama 3.1 8B** (no GPU needed, 16–32GB RAM), Mistral 7B, or Qwen2.5 14B
- Ollama exposes a local REST API that mimics OpenAI format — model-agnostic middleware

### Data privacy
- All sensitive vehicle/customer data stays within the dealership network
- Anonymised metadata only (if cloud is ever used) — strip PII before any external call
- Designed to comply with India's DPDPA 2023

### Integration approach
- **Phase 1 MVP**: Standalone PWA (tablet-first web app), manual VIN/job entry
- **Phase 2**: REST API integration with DMS platforms (Hero HMCL DMS, Bajaj, CDK, Reynolds & Reynolds)
- Webhook trigger: when job status hits "ready for PDI" in DMS → call local Ollama → return checklist

---

## Tech stack (recommended)

| Layer | Choice | Notes |
|---|---|---|
| Backend | Node.js (Express) or Python (FastAPI) | Middleware between DMS and Ollama |
| Local AI | Ollama + Llama 3.1 8B | Runs on dealership server |
| Database | PostgreSQL | Vehicle history cache, checklists, sign-offs |
| Frontend | React + Tailwind (PWA) | Tablet-optimised, offline-capable |
| Auth | JWT + role-based (advisor / manager / admin) | |
| PDF generation | Puppeteer or pdfkit | Digital sign-off reports |
| WhatsApp | Twilio or Meta Cloud API | Customer summary on sign-off |

---

## Ollama API call (core of the product)

```javascript
// Vehicle context assembled from DMS + OBD data
const vehicleContext = buildVehicleContext(vehicleData); // see schema below

const response = await fetch("http://localhost:11434/api/generate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "llama3.1",
    prompt: SYSTEM_PROMPT + "\n\n" + vehicleContext,
    stream: false,
    format: "json"  // forces structured JSON output
  })
});

const result = await response.json();
const checklist = JSON.parse(result.response);
```

---

## System prompt (starting point — needs refinement with real data)

```
You are a vehicle pre-delivery inspection assistant for automotive service centres in India.

You will receive a structured vehicle history packet. Your job is to:
1. Analyse the service history and identify patterns (recurring issues, overdue intervals, unresolved complaints)
2. Cross-reference with known failure patterns for the vehicle model and mileage range
3. Generate a prioritised checklist of checks the service advisor must perform before releasing the vehicle

Return ONLY a valid JSON object. No preamble. No explanation outside the JSON.

Schema:
{
  "vehicle_summary": "string — one sentence summarising key risk factors",
  "checklist": [
    {
      "id": "string",
      "category": "critical | predictive | routine",
      "priority_score": number (1-10, 10 = most urgent),
      "check_title": "string",
      "reasoning": "string — why this is flagged, in plain language for the advisor",
      "estimated_minutes": number,
      "pass_fail_required": boolean
    }
  ]
}
```

---

## Vehicle context packet schema

```javascript
function buildVehicleContext(data) {
  return `
VEHICLE PROFILE
- Registration: ${data.registration}
- Make/Model/Variant: ${data.make} ${data.model} ${data.variant}
- Year: ${data.year}
- Engine: ${data.engine}
- Total mileage: ${data.mileage} km
- Current job: ${data.currentJob.type} — Job #${data.currentJob.id}
- Advisor notes: ${data.currentJob.advisorNotes}

SERVICE HISTORY (chronological, most recent first)
${data.serviceHistory.map(s =>
  `- ${s.date} | ${s.mileage}km | ${s.jobType} | Parts: ${s.partsReplaced.join(', ')} | Notes: ${s.notes}`
).join('\n')}

ACTIVE FAULT CODES (OBD)
${data.dtcs.active.map(d => `- ${d.code}: ${d.description}`).join('\n')}

PREVIOUSLY CLEARED CODES
${data.dtcs.cleared.map(d => `- ${d.code}: ${d.description} (cleared ${d.clearedDate})`).join('\n')}

MANUFACTURER ALERTS
${data.tsbs.map(t => `- TSB ${t.id}: ${t.description}`).join('\n')}
`.trim();
}
```

---

## Database schema (core tables)

```sql
-- Vehicles
CREATE TABLE vehicles (
  id UUID PRIMARY KEY,
  registration VARCHAR(20) UNIQUE NOT NULL,
  make VARCHAR(50), model VARCHAR(50), variant VARCHAR(50),
  year INT, engine VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Service jobs
CREATE TABLE service_jobs (
  id UUID PRIMARY KEY,
  vehicle_id UUID REFERENCES vehicles(id),
  dealership_id UUID,
  job_type VARCHAR(100),
  mileage_at_service INT,
  advisor_id UUID,
  status VARCHAR(50) DEFAULT 'open', -- open | pdi_ready | pdi_in_progress | signed_off
  advisor_notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  signed_off_at TIMESTAMP
);

-- AI-generated checklists
CREATE TABLE checklists (
  id UUID PRIMARY KEY,
  job_id UUID REFERENCES service_jobs(id),
  generated_at TIMESTAMP DEFAULT NOW(),
  model_used VARCHAR(100),
  vehicle_summary TEXT,
  raw_ai_response JSONB
);

-- Checklist items
CREATE TABLE checklist_items (
  id UUID PRIMARY KEY,
  checklist_id UUID REFERENCES checklists(id),
  category VARCHAR(20), -- critical | predictive | routine
  priority_score INT,
  check_title VARCHAR(200),
  reasoning TEXT,
  estimated_minutes INT,
  status VARCHAR(20) DEFAULT 'pending', -- pending | pass | fail | flagged
  advisor_note TEXT,
  photo_url TEXT,
  completed_at TIMESTAMP
);

-- Sign-offs
CREATE TABLE signoffs (
  id UUID PRIMARY KEY,
  job_id UUID REFERENCES service_jobs(id),
  advisor_id UUID,
  signed_at TIMESTAMP DEFAULT NOW(),
  signature_data TEXT, -- base64 SVG
  pdf_url TEXT,
  whatsapp_sent BOOLEAN DEFAULT FALSE,
  flags_for_customer JSONB
);
```

---

## UI — 4 screens already wireframed

Full interactive HTML wireframes are in: `serviceiq_wireframes.html`

| Screen | Description |
|---|---|
| 1 — Dashboard | Day's job queue, AI readiness status, stats strip |
| 2 — AI Checklist | 3-tier checklist (critical / predictive / routine), AI reasoning per item, pass/fail/photo |
| 3 — Sign-off | Summary, customer flags, advisor signature, PDF + WhatsApp |
| 4 — Vehicle history | Service timeline, active DTCs, AI reasoning transparency |

---

## Business model

| Tier | Price | Target |
|---|---|---|
| Starter | ₹4,999/mo | Small independent centres |
| Dealership | ₹9,999/mo | Authorised single-brand outlets |
| Enterprise | Custom | Multi-brand dealer groups |

---

## Go-to-market

- **Phase 1 (Months 1–3)**: 1 pilot dealership, Mumbai, run alongside paper process
- **Phase 2 (Months 4–8)**: 5–10 paying dealerships, first DMS integrations
- **Phase 3 (Month 9+)**: Multi-brand dealer groups, OEM partnerships

---

## Files already created (from design session)

- `serviceiq_wireframes.html` — full 4-screen interactive wireframe
- `serviceiq_pitch.pptx` — 10-slide pitch deck (navy/teal palette, Cambria/Calibri fonts)

---

## Where to start in Claude Code

Suggested first prompt after pasting this briefing:

> "Based on this briefing, scaffold the Node.js/Express backend for ServiceIQ. Start with: project structure, Ollama integration route, vehicle context builder, and the PostgreSQL schema as migrations."

Or if you want frontend first:

> "Based on this briefing, scaffold a React PWA for ServiceIQ. Start with the Dashboard screen and the AI Checklist screen, using Tailwind CSS, matching the wireframe descriptions."

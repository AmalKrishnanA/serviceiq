const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { generateChecklist } = require('../services/ollamaService');

const router = express.Router();

// POST /checklists/generate — generate AI checklist for a job
router.post('/generate', requireAuth, async (req, res, next) => {
  try {
    const { job_id } = req.body;
    if (!job_id) return res.status(400).json({ error: 'job_id is required' });

    // Load job + vehicle
    const jobResult = await db.query(
      `SELECT sj.*, v.registration, v.make, v.model, v.variant, v.year, v.engine, v.mileage
       FROM service_jobs sj
       JOIN vehicles v ON v.id = sj.vehicle_id
       WHERE sj.id = $1`,
      [job_id]
    );
    if (!jobResult.rows[0]) return res.status(404).json({ error: 'Job not found' });
    const job = jobResult.rows[0];

    // Load service history
    const historyResult = await db.query(
      `SELECT date, mileage_at_service AS mileage, job_type, parts_replaced, notes
       FROM service_history
       WHERE vehicle_id = $1
       ORDER BY date DESC`,
      [job.vehicle_id]
    );

    // Load DTCs
    const dtcResult = await db.query(
      `SELECT code, description, status, cleared_date
       FROM dtcs WHERE vehicle_id = $1`,
      [job.vehicle_id]
    );
    const activeDTCs = dtcResult.rows.filter(d => d.status === 'active');
    const clearedDTCs = dtcResult.rows.filter(d => d.status === 'cleared');

    // Load TSBs
    const tsbResult = await db.query(
      `SELECT tsb_id AS id, description FROM tsbs
       WHERE make = $1 AND (model = $2 OR model IS NULL)`,
      [job.make, job.model]
    );

    const vehicleData = {
      registration: job.registration,
      make: job.make,
      model: job.model,
      variant: job.variant,
      year: job.year,
      engine: job.engine,
      mileage: job.mileage,
      currentJob: {
        id: job.id,
        type: job.job_type,
        advisorNotes: job.advisor_notes,
      },
      serviceHistory: historyResult.rows.map(h => ({
        date: h.date,
        mileage: h.mileage,
        jobType: h.job_type,
        partsReplaced: h.parts_replaced || [],
        notes: h.notes,
      })),
      dtcs: {
        active: activeDTCs.map(d => ({ code: d.code, description: d.description })),
        cleared: clearedDTCs.map(d => ({ code: d.code, description: d.description, clearedDate: d.cleared_date })),
      },
      tsbs: tsbResult.rows,
    };

    const { checklist: aiResult, modelUsed } = await generateChecklist(vehicleData);

    // Persist checklist
    const checklistId = uuidv4();
    await db.query(
      `INSERT INTO checklists (id, job_id, model_used, vehicle_summary, raw_ai_response)
       VALUES ($1, $2, $3, $4, $5)`,
      [checklistId, job_id, modelUsed, aiResult.vehicle_summary, JSON.stringify(aiResult)]
    );

    // Persist checklist items
    const itemInserts = aiResult.checklist.map(item =>
      db.query(
        `INSERT INTO checklist_items
           (id, checklist_id, category, priority_score, check_title, reasoning, estimated_minutes, pass_fail_required)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [uuidv4(), checklistId, item.category, item.priority_score, item.check_title, item.reasoning, item.estimated_minutes, item.pass_fail_required]
      )
    );
    await Promise.all(itemInserts);

    // Update job status to pdi_in_progress
    await db.query(
      `UPDATE service_jobs SET status = 'pdi_in_progress' WHERE id = $1 AND status = 'pdi_ready'`,
      [job_id]
    );

    const items = await db.query(
      'SELECT * FROM checklist_items WHERE checklist_id = $1 ORDER BY priority_score DESC',
      [checklistId]
    );

    res.status(201).json({
      checklist_id: checklistId,
      vehicle_summary: aiResult.vehicle_summary,
      model_used: modelUsed,
      items: items.rows,
    });
  } catch (err) {
    next(err);
  }
});

// GET /checklists/:id — get checklist with items
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const checklist = await db.query('SELECT * FROM checklists WHERE id = $1', [req.params.id]);
    if (!checklist.rows[0]) return res.status(404).json({ error: 'Checklist not found' });

    const items = await db.query(
      'SELECT * FROM checklist_items WHERE checklist_id = $1 ORDER BY priority_score DESC',
      [req.params.id]
    );

    res.json({ checklist: checklist.rows[0], items: items.rows });
  } catch (err) {
    next(err);
  }
});

// GET /checklists/job/:job_id — get latest checklist for a job
router.get('/job/:job_id', requireAuth, async (req, res, next) => {
  try {
    const checklist = await db.query(
      'SELECT * FROM checklists WHERE job_id = $1 ORDER BY generated_at DESC LIMIT 1',
      [req.params.job_id]
    );
    if (!checklist.rows[0]) return res.status(404).json({ error: 'No checklist for this job' });

    const items = await db.query(
      'SELECT * FROM checklist_items WHERE checklist_id = $1 ORDER BY priority_score DESC',
      [checklist.rows[0].id]
    );

    res.json({ checklist: checklist.rows[0], items: items.rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /checklists/items/:item_id — mark item pass/fail/flagged
router.patch('/items/:item_id', requireAuth, async (req, res, next) => {
  try {
    const { status, advisor_note, photo_url } = req.body;
    const VALID = ['pending', 'pass', 'fail', 'flagged'];
    if (status && !VALID.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${VALID.join(', ')}` });
    }

    const completedAt = (status === 'pass' || status === 'fail' || status === 'flagged')
      ? 'NOW()'
      : 'completed_at';

    const result = await db.query(
      `UPDATE checklist_items SET
        status = COALESCE($1, status),
        advisor_note = COALESCE($2, advisor_note),
        photo_url = COALESCE($3, photo_url),
        completed_at = CASE WHEN $1 IN ('pass','fail','flagged') THEN NOW() ELSE completed_at END
       WHERE id = $4 RETURNING *`,
      [status, advisor_note, photo_url, req.params.item_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Checklist item not found' });
    res.json({ item: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

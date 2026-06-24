const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /signoffs — create sign-off for a job
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { job_id, signature_data, flags_for_customer } = req.body;
    if (!job_id) return res.status(400).json({ error: 'job_id is required' });

    // Verify all required checklist items are completed
    const pendingItems = await db.query(
      `SELECT ci.id FROM checklist_items ci
       JOIN checklists c ON c.id = ci.checklist_id
       WHERE c.job_id = $1
         AND ci.pass_fail_required = true
         AND ci.status = 'pending'`,
      [job_id]
    );

    if (pendingItems.rows.length > 0) {
      return res.status(422).json({
        error: 'Cannot sign off — required checklist items are still pending',
        pending_count: pendingItems.rows.length,
      });
    }

    const signoffId = uuidv4();
    const result = await db.query(
      `INSERT INTO signoffs (id, job_id, advisor_id, signature_data, flags_for_customer)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [signoffId, job_id, req.user.sub, signature_data || null, JSON.stringify(flags_for_customer || [])]
    );

    await db.query(
      `UPDATE service_jobs SET status = 'signed_off', signed_off_at = NOW() WHERE id = $1`,
      [job_id]
    );

    res.status(201).json({ signoff: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /signoffs/:id
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT so.*, sj.job_type, v.registration, v.make, v.model,
              u.name AS advisor_name
       FROM signoffs so
       JOIN service_jobs sj ON sj.id = so.job_id
       JOIN vehicles v ON v.id = sj.vehicle_id
       LEFT JOIN users u ON u.id = so.advisor_id
       WHERE so.id = $1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Sign-off not found' });
    res.json({ signoff: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /signoffs/job/:job_id
router.get('/job/:job_id', requireAuth, async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT * FROM signoffs WHERE job_id = $1 ORDER BY signed_at DESC LIMIT 1',
      [req.params.job_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'No sign-off for this job' });
    res.json({ signoff: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /signoffs/:id/pdf — attach generated PDF URL
router.patch('/:id/pdf', requireAuth, async (req, res, next) => {
  try {
    const { pdf_url } = req.body;
    if (!pdf_url) return res.status(400).json({ error: 'pdf_url is required' });

    const result = await db.query(
      'UPDATE signoffs SET pdf_url = $1 WHERE id = $2 RETURNING *',
      [pdf_url, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Sign-off not found' });
    res.json({ signoff: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /signoffs/:id/whatsapp — mark WhatsApp summary sent
router.patch('/:id/whatsapp', requireAuth, async (req, res, next) => {
  try {
    const result = await db.query(
      'UPDATE signoffs SET whatsapp_sent = true WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Sign-off not found' });
    res.json({ signoff: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const VALID_STATUSES = ['open', 'pdi_ready', 'pdi_in_progress', 'signed_off'];

// GET /jobs — list today's jobs for this dealership
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { status, date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    let query = `
      SELECT sj.*, v.registration, v.make, v.model, v.mileage,
             u.name AS advisor_name
      FROM service_jobs sj
      JOIN vehicles v ON v.id = sj.vehicle_id
      LEFT JOIN users u ON u.id = sj.advisor_id
      WHERE sj.dealership_id = $1
        AND DATE(sj.created_at) = $2
    `;
    const params = [req.user.dealership_id, targetDate];

    if (status) {
      params.push(status);
      query += ` AND sj.status = $${params.length}`;
    }

    query += ' ORDER BY sj.created_at DESC';
    const result = await db.query(query, params);
    res.json({ jobs: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /jobs/:id
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT sj.*, v.registration, v.make, v.model, v.variant, v.year, v.engine, v.mileage,
              u.name AS advisor_name
       FROM service_jobs sj
       JOIN vehicles v ON v.id = sj.vehicle_id
       LEFT JOIN users u ON u.id = sj.advisor_id
       WHERE sj.id = $1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Job not found' });
    res.json({ job: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /jobs
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { vehicle_id, job_type, mileage_at_service, advisor_notes } = req.body;
    if (!vehicle_id || !job_type) {
      return res.status(400).json({ error: 'vehicle_id and job_type are required' });
    }

    const result = await db.query(
      `INSERT INTO service_jobs (id, vehicle_id, dealership_id, job_type, mileage_at_service, advisor_id, advisor_notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [uuidv4(), vehicle_id, req.user.dealership_id, job_type, mileage_at_service, req.user.sub, advisor_notes]
    );

    res.status(201).json({ job: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /jobs/:id/status
router.patch('/:id/status', requireAuth, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
    }

    const extra = status === 'signed_off' ? ', signed_off_at = NOW()' : '';
    const result = await db.query(
      `UPDATE service_jobs SET status = $1${extra} WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Job not found' });
    res.json({ job: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /jobs/:id
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const { advisor_notes, mileage_at_service } = req.body;
    const result = await db.query(
      `UPDATE service_jobs SET
        advisor_notes = COALESCE($1, advisor_notes),
        mileage_at_service = COALESCE($2, mileage_at_service)
       WHERE id = $3 RETURNING *`,
      [advisor_notes, mileage_at_service, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Job not found' });
    res.json({ job: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

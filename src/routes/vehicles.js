const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /vehicles — list vehicles for this dealership
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT v.*, COUNT(sj.id) AS job_count
      FROM vehicles v
      LEFT JOIN service_jobs sj ON sj.vehicle_id = v.id
    `;
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      query += ` WHERE v.registration ILIKE $1 OR v.make ILIKE $1 OR v.model ILIKE $1`;
    }

    query += ' GROUP BY v.id ORDER BY v.created_at DESC LIMIT 50';
    const result = await db.query(query, params);
    res.json({ vehicles: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /vehicles/:id
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const vehicle = await db.query('SELECT * FROM vehicles WHERE id = $1', [req.params.id]);
    if (!vehicle.rows[0]) return res.status(404).json({ error: 'Vehicle not found' });

    const jobs = await db.query(
      'SELECT * FROM service_jobs WHERE vehicle_id = $1 ORDER BY created_at DESC',
      [req.params.id]
    );

    res.json({ vehicle: vehicle.rows[0], jobs: jobs.rows });
  } catch (err) {
    next(err);
  }
});

// POST /vehicles
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { registration, make, model, variant, year, engine } = req.body;
    if (!registration || !make || !model) {
      return res.status(400).json({ error: 'registration, make, and model are required' });
    }

    const result = await db.query(
      `INSERT INTO vehicles (id, registration, make, model, variant, year, engine)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [uuidv4(), registration.toUpperCase(), make, model, variant, year, engine]
    );

    res.status(201).json({ vehicle: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /vehicles/:id
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const { make, model, variant, year, engine } = req.body;
    const result = await db.query(
      `UPDATE vehicles SET
        make = COALESCE($1, make),
        model = COALESCE($2, model),
        variant = COALESCE($3, variant),
        year = COALESCE($4, year),
        engine = COALESCE($5, engine)
       WHERE id = $6 RETURNING *`,
      [make, model, variant, year, engine, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Vehicle not found' });
    res.json({ vehicle: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

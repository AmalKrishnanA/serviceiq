require('dotenv').config();
const { query } = require('../src/config/database');

async function seed() {
  // Dealership
  const { rows: [dealership] } = await query(`
    INSERT INTO dealerships (name, city, brand)
    VALUES ('Hero MotoCorp Mumbai Central', 'Mumbai', 'Hero')
    ON CONFLICT DO NOTHING
    RETURNING id
  `);

  // If already existed, fetch it
  const dealershipId = dealership?.id || (await query(`SELECT id FROM dealerships LIMIT 1`)).rows[0].id;

  // Attach the advisor to this dealership
  await query(`UPDATE users SET dealership_id = $1 WHERE email = 'advisor@demo.com'`, [dealershipId]);
  const { rows: [advisor] } = await query(`SELECT id FROM users WHERE email = 'advisor@demo.com'`);

  // Vehicles
  const vehicles = [
    { registration: 'MH01AB1234', make: 'Hero', model: 'Splendor Plus', variant: 'Kick', year: 2021, engine: '97.2cc OHC', mileage: 28400 },
    { registration: 'MH02CD5678', make: 'Honda', model: 'Activa 6G', variant: 'Standard', year: 2022, engine: '109.51cc OBD2', mileage: 14200 },
    { registration: 'MH03EF9012', make: 'Bajaj', model: 'Pulsar 150', variant: 'Twin Disc', year: 2020, engine: '149.5cc DTS-i', mileage: 41700 },
    { registration: 'MH04GH3456', make: 'TVS', model: 'Jupiter 125', variant: 'SmartXonnect', year: 2023, engine: '124.8cc', mileage: 6800 },
    { registration: 'MH05IJ7890', make: 'Hero', model: 'HF Deluxe', variant: 'Self', year: 2019, engine: '97.2cc OHC', mileage: 52300 },
  ];

  const vehicleIds = [];
  for (const v of vehicles) {
    const { rows: [row] } = await query(`
      INSERT INTO vehicles (registration, make, model, variant, year, engine, mileage)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (registration) DO UPDATE SET mileage = EXCLUDED.mileage
      RETURNING id
    `, [v.registration, v.make, v.model, v.variant, v.year, v.engine, v.mileage]);
    vehicleIds.push(row.id);
  }

  // Service history for each vehicle
  const historyData = [
    // MH01AB1234 — Splendor Plus
    { vid: vehicleIds[0], date: '2025-11-10', mileage: 25000, jobType: 'Periodic Service', parts: ['Engine oil', 'Oil filter', 'Air filter'], notes: 'Customer reported vibration at idle. Checked and adjusted carburetor.' },
    { vid: vehicleIds[0], date: '2025-05-03', mileage: 20000, jobType: 'Periodic Service', parts: ['Engine oil', 'Spark plug'], notes: 'Routine 20K service.' },
    { vid: vehicleIds[0], date: '2024-10-18', mileage: 15000, jobType: 'Periodic Service', parts: ['Engine oil', 'Oil filter'], notes: 'Chain slack adjusted.' },
    // MH02CD5678 — Activa
    { vid: vehicleIds[1], date: '2026-01-15', mileage: 12000, jobType: 'Periodic Service', parts: ['Engine oil', 'Air filter'], notes: 'Minor brake adjustment done.' },
    { vid: vehicleIds[1], date: '2025-07-20', mileage: 8000, jobType: 'Periodic Service', parts: ['Engine oil'], notes: 'No issues reported.' },
    // MH03EF9012 — Pulsar
    { vid: vehicleIds[2], date: '2026-02-28', mileage: 40000, jobType: 'Major Service', parts: ['Engine oil', 'Oil filter', 'Air filter', 'Spark plug', 'Chain sprocket kit'], notes: 'Customer complained of hard shifting. Clutch plates inspected — within tolerance.' },
    { vid: vehicleIds[2], date: '2025-08-12', mileage: 35000, jobType: 'Periodic Service', parts: ['Engine oil', 'Brake pads (front)'], notes: 'Front brake pads worn, replaced.' },
    { vid: vehicleIds[2], date: '2025-02-05', mileage: 30000, jobType: 'Periodic Service', parts: ['Engine oil', 'Oil filter'], notes: 'Small engine oil leak noticed near head gasket. Monitored — not severe.' },
    // MH04GH3456 — Jupiter — mostly new
    { vid: vehicleIds[3], date: '2025-12-01', mileage: 4000, jobType: 'First Free Service', parts: ['Engine oil'], notes: 'First service, no issues.' },
    // MH05IJ7890 — HF Deluxe — old, high mileage
    { vid: vehicleIds[4], date: '2025-10-05', mileage: 50000, jobType: 'Major Service', parts: ['Engine oil', 'Oil filter', 'Air filter', 'Spark plug', 'Brake shoes (rear)', 'Clutch cable'], notes: 'Multiple worn parts replaced at 50K. Customer noted smoke on cold start.' },
    { vid: vehicleIds[4], date: '2025-04-14', mileage: 45000, jobType: 'Periodic Service', parts: ['Engine oil', 'Oil filter'], notes: 'Battery voltage low, advised replacement soon.' },
    { vid: vehicleIds[4], date: '2024-09-30', mileage: 40000, jobType: 'Periodic Service', parts: ['Engine oil', 'Air filter', 'Chain'], notes: 'Chain replaced. Carburetor cleaned.' },
  ];

  for (const h of historyData) {
    await query(`
      INSERT INTO service_history (vehicle_id, date, mileage_at_service, job_type, parts_replaced, notes)
      VALUES ($1,$2,$3,$4,$5,$6)
    `, [h.vid, h.date, h.mileage, h.jobType, h.parts, h.notes]);
  }

  // DTCs
  const dtcs = [
    { vid: vehicleIds[2], code: 'P0301', description: 'Cylinder 1 misfire detected', status: 'active' },
    { vid: vehicleIds[2], code: 'P0420', description: 'Catalyst system efficiency below threshold', status: 'cleared', clearedDate: '2026-02-28' },
    { vid: vehicleIds[4], code: 'P0107', description: 'MAP sensor circuit low input', status: 'active' },
    { vid: vehicleIds[4], code: 'P0171', description: 'System too lean (bank 1)', status: 'active' },
  ];

  for (const d of dtcs) {
    await query(`
      INSERT INTO dtcs (vehicle_id, code, description, status, cleared_date)
      VALUES ($1,$2,$3,$4,$5)
    `, [d.vid, d.code, d.description, d.status, d.clearedDate || null]);
  }

  // TSBs
  const tsbs = [
    { id: 'TSB-HERO-2024-011', make: 'Hero', model: 'Splendor Plus', description: 'Updated CDI unit firmware to resolve intermittent no-start in cold weather below 10°C' },
    { id: 'TSB-HERO-2024-023', make: 'Hero', model: null, description: 'Revised engine oil specification — switch to 10W-40 fully synthetic for engines above 30,000 km' },
    { id: 'TSB-BAJ-2025-007', make: 'Bajaj', model: 'Pulsar 150', description: 'Inspect clutch basket for hairline cracks on units manufactured Jan–Mar 2020 (batch BL20A)' },
  ];

  for (const t of tsbs) {
    await query(`
      INSERT INTO tsbs (tsb_id, make, model, description)
      VALUES ($1,$2,$3,$4)
      ON CONFLICT (tsb_id) DO NOTHING
    `, [t.id, t.make, t.model, t.description]);
  }

  // Today's service jobs — mix of statuses
  const today = new Date().toISOString().split('T')[0];
  const jobs = [
    { vehicleId: vehicleIds[0], jobType: 'Periodic Service', mileage: 28400, status: 'pdi_ready', notes: 'Customer says engine feels sluggish above 60 kmph.' },
    { vehicleId: vehicleIds[1], jobType: 'Brake Inspection', mileage: 14200, status: 'pdi_ready', notes: 'Squealing from front brake reported by customer.' },
    { vehicleId: vehicleIds[2], jobType: 'Major Service + DTC Investigation', mileage: 41700, status: 'pdi_in_progress', notes: 'Active misfire code. Check plugs and coil.' },
    { vehicleId: vehicleIds[3], jobType: 'Free Service', mileage: 6800, status: 'open', notes: '' },
    { vehicleId: vehicleIds[4], jobType: 'Engine Oil Leak Diagnosis', mileage: 52300, status: 'signed_off', notes: 'Smoke on cold start. Check piston rings / valve seals.' },
  ];

  for (const j of jobs) {
    await query(`
      INSERT INTO service_jobs (vehicle_id, dealership_id, job_type, mileage_at_service, advisor_id, status, advisor_notes, signed_off_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
    `, [
      j.vehicleId, dealershipId, j.jobType, j.mileage, advisor.id, j.status, j.notes,
      j.status === 'signed_off' ? new Date().toISOString() : null,
    ]);
  }

  console.log('Seed complete.');
  console.log(`  Dealership: Hero MotoCorp Mumbai Central`);
  console.log(`  Vehicles:   ${vehicles.length}`);
  console.log(`  Jobs today: ${jobs.length} (2 × pdi_ready, 1 × pdi_in_progress, 1 × open, 1 × signed_off)`);
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
